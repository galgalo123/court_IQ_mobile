import type { ServerGameEvent } from '@/lib/api';

// Builds a box score from a game's event log, the same way for a live game or a finished one.
// Undone events (VOID) are left out, assists only count if their basket still stands, minutes come from
// the game clock and substitutions, and plus/minus is the score difference while a player is on court.

export type PlayerBox = {
  playerId: number;
  min: number; // seconds played
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  plusMinus: number;
};

export type PlayLine = {
  clientId: string;
  period: number;
  clockSeconds: number;
  team: 'US' | 'OPP';
  type: string;
  playerId: number | null;
  otherPlayerId: number | null;
  assistId: number | null;
  points: number;
  usScore: number;
  oppScore: number;
};

export type BoxScore = {
  players: PlayerBox[];
  team: Omit<PlayerBox, 'playerId' | 'min' | 'plusMinus'>;
  usScore: number;
  oppScore: number;
  periods: { period: number; us: number; opp: number }[];
  plays: PlayLine[]; // newest first
  onCourt: number[];
  period: number;
  clockSeconds: number | null;
};

const POINTS: Record<string, number> = { FG2_MADE: 2, FG3_MADE: 3, FT_MADE: 1 };
const STAT_TYPES = new Set(['FG2_MADE', 'FG2_MISS', 'FG3_MADE', 'FG3_MISS', 'FT_MADE', 'FT_MISS', 'OREB', 'DREB', 'STL', 'BLK', 'TO', 'FOUL']);

const empty = (playerId: number): PlayerBox => ({
  playerId, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
  oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, plusMinus: 0,
});

export function buildBoxScore(events: ServerGameEvent[], periodSeconds = 600): BoxScore {
  const ordered = [...events].sort((a, b) => a.seq - b.seq);
  const voided = new Set(ordered.filter((e) => e.type === 'VOID' && e.refClientId).map((e) => e.refClientId!));
  const live = ordered.filter((e) => e.type !== 'VOID' && !voided.has(e.clientId));
  const standingShots = new Set(live.filter((e) => e.type in POINTS).map((e) => e.clientId));
  const assistFor = new Map<string, number>(); // basket clientId -> assisting player
  for (const e of live) {
    if (e.type === 'ASSIST' && e.refClientId && standingShots.has(e.refClientId) && e.playerId !== null) {
      assistFor.set(e.refClientId, e.playerId);
    }
  }

  const box = new Map<number, PlayerBox>();
  const get = (id: number) => {
    let line = box.get(id);
    if (!line) box.set(id, (line = empty(id)));
    return line;
  };

  let onCourt: number[] = [];
  let running = false;
  let period = 1;
  let clock: number | null = periodSeconds;
  let us = 0;
  let opp = 0;
  const periodScores = new Map<number, { us: number; opp: number }>();
  const plays: PlayLine[] = [];

  // Credits playing time to everyone on court, from the last known clock down to `to`.
  const creditTo = (to: number) => {
    if (running && clock !== null && to < clock) {
      for (const id of onCourt) get(id).min += clock - to;
    }
    clock = to;
  };

  for (const e of live) {
    if (e.period !== period) {
      // The clock ran out without a stop being recorded: the rest of the period was played.
      if (running) creditTo(0);
      running = false;
      period = e.period;
      clock = e.clockSeconds;
    }

    switch (e.type) {
      case 'CLOCK_START':
        clock = e.clockSeconds;
        running = true;
        break;
      case 'CLOCK_STOP':
      case 'END':
        creditTo(e.clockSeconds);
        running = false;
        break;
      case 'PERIOD':
        if (running) creditTo(0);
        running = false;
        period = e.period;
        clock = e.clockSeconds;
        break;
      case 'SUB':
        creditTo(e.clockSeconds);
        if (e.playerId !== null) {
          get(e.playerId);
          onCourt = onCourt.filter((id) => id !== e.otherPlayerId && id !== e.playerId);
          onCourt.push(e.playerId);
          plays.push(line(e, null, 0, us, opp));
        }
        break;
      default: {
        if (!STAT_TYPES.has(e.type)) break;
        creditTo(e.clockSeconds);
        const points = POINTS[e.type] ?? 0;
        if (e.team === 'OPP') {
          opp += points;
        } else if (e.playerId !== null) {
          const p = get(e.playerId);
          p.pts += points;
          if (e.type.startsWith('FG')) {
            p.fga += 1;
            if (e.type.endsWith('MADE')) p.fgm += 1;
          }
          if (e.type.startsWith('FG3')) {
            p.tpa += 1;
            if (e.type === 'FG3_MADE') p.tpm += 1;
          }
          if (e.type.startsWith('FT')) {
            p.fta += 1;
            if (e.type === 'FT_MADE') p.ftm += 1;
          }
          if (e.type === 'OREB') p.oreb += 1;
          if (e.type === 'DREB') p.dreb += 1;
          if (e.type === 'STL') p.stl += 1;
          if (e.type === 'BLK') p.blk += 1;
          if (e.type === 'TO') p.tov += 1;
          if (e.type === 'FOUL') p.pf += 1;
          us += points;
          const assist = assistFor.get(e.clientId);
          if (assist !== undefined) get(assist).ast += 1;
        }
        if (points > 0) {
          for (const id of onCourt) get(id).plusMinus += e.team === 'OPP' ? -points : points;
          const ps = periodScores.get(e.period) ?? { us: 0, opp: 0 };
          if (e.team === 'OPP') ps.opp += points;
          else ps.us += points;
          periodScores.set(e.period, ps);
        }
        plays.push(line(e, assistFor.get(e.clientId) ?? null, points, us, opp));
      }
    }
  }

  const players = [...box.values()].sort((a, b) => b.min - a.min || b.pts - a.pts);
  const team = players.reduce(
    (t, p) => ({
      pts: t.pts + p.pts, fgm: t.fgm + p.fgm, fga: t.fga + p.fga, tpm: t.tpm + p.tpm, tpa: t.tpa + p.tpa,
      ftm: t.ftm + p.ftm, fta: t.fta + p.fta, oreb: t.oreb + p.oreb, dreb: t.dreb + p.dreb, ast: t.ast + p.ast,
      stl: t.stl + p.stl, blk: t.blk + p.blk, tov: t.tov + p.tov, pf: t.pf + p.pf,
    }),
    { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 },
  );
  const lastPeriod = Math.max(period, ...periodScores.keys(), 1);
  const periods = Array.from({ length: Math.max(4, lastPeriod) }, (_, i) => ({
    period: i + 1,
    us: periodScores.get(i + 1)?.us ?? 0,
    opp: periodScores.get(i + 1)?.opp ?? 0,
  }));

  return { players, team, usScore: us, oppScore: opp, periods, plays: plays.reverse(), onCourt, period, clockSeconds: clock };
}

function line(e: ServerGameEvent, assistId: number | null, points: number, us: number, opp: number): PlayLine {
  return {
    clientId: e.clientId,
    period: e.period,
    clockSeconds: e.clockSeconds,
    team: e.team,
    type: e.type,
    playerId: e.playerId,
    otherPlayerId: e.otherPlayerId,
    assistId,
    points,
    usScore: us,
    oppScore: opp,
  };
}

// Shooting percentage as a whole number, or a dash when there were no attempts.
export function pct(made: number, attempts: number): string {
  return attempts === 0 ? '—' : `${Math.round((made / attempts) * 100)}%`;
}

// True shooting %: points per shooting possession, counting free-throw trips at 0.44.
export function trueShooting(p: Pick<PlayerBox, 'pts' | 'fga' | 'fta'>): string {
  const denom = 2 * (p.fga + 0.44 * p.fta);
  return denom === 0 ? '—' : `${Math.round((p.pts / denom) * 100)}%`;
}

export function minutes(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
