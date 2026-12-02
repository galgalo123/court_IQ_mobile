import type { ServerGameEvent } from '@/lib/api';
import { isFoul } from './fouls';

// Builds a box score for both teams from a game's event log, the same way for a live game or a finished one.
// Undone events (VOID) are left out, assists only count if their basket still stands, minutes come from
// the game clock and substitutions, and plus/minus is the score difference while a player is on court.
// Our players are keyed by roster id; opponents by jersey number, with UNKNOWN for plays where the manager
// didn't see who it was.

export const UNKNOWN = -1;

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

export type TeamBox = Omit<PlayerBox, 'playerId' | 'min' | 'plusMinus'>;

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
  team: TeamBox;
  oppPlayers: PlayerBox[]; // empty when only the opponent's score was recorded
  oppTeam: TeamBox;
  usScore: number;
  oppScore: number;
  periods: { period: number; us: number; opp: number }[];
  plays: PlayLine[]; // newest first
  onCourt: number[];
  oppOnCourt: number[];
  period: number;
  clockSeconds: number | null;
};

const POINTS: Record<string, number> = { FG2_MADE: 2, FG3_MADE: 3, FT_MADE: 1 };
const STAT_TYPES = new Set(['FG2_MADE', 'FG2_MISS', 'FG3_MADE', 'FG3_MISS', 'FT_MADE', 'FT_MISS', 'OREB', 'DREB', 'STL', 'BLK', 'TO', 'FOUL', 'FOUL_T', 'FOUL_U', 'FOUL_D']);

const empty = (playerId: number): PlayerBox => ({
  playerId, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
  oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, plusMinus: 0,
});

const emptyTeam = (): TeamBox => ({ pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 });

function addStat(p: PlayerBox, type: string, points: number) {
  p.pts += points;
  if (type.startsWith('FG')) {
    p.fga += 1;
    if (type.endsWith('MADE')) p.fgm += 1;
  }
  if (type.startsWith('FG3')) {
    p.tpa += 1;
    if (type === 'FG3_MADE') p.tpm += 1;
  }
  if (type.startsWith('FT')) {
    p.fta += 1;
    if (type === 'FT_MADE') p.ftm += 1;
  }
  if (type === 'OREB') p.oreb += 1;
  if (type === 'DREB') p.dreb += 1;
  if (type === 'STL') p.stl += 1;
  if (type === 'BLK') p.blk += 1;
  if (type === 'TO') p.tov += 1;
  if (isFoul(type)) p.pf += 1;
}

export function teamTotals(players: PlayerBox[]): TeamBox {
  return players.reduce(
    (t, p) => ({
      pts: t.pts + p.pts, fgm: t.fgm + p.fgm, fga: t.fga + p.fga, tpm: t.tpm + p.tpm, tpa: t.tpa + p.tpa,
      ftm: t.ftm + p.ftm, fta: t.fta + p.fta, oreb: t.oreb + p.oreb, dreb: t.dreb + p.dreb, ast: t.ast + p.ast,
      stl: t.stl + p.stl, blk: t.blk + p.blk, tov: t.tov + p.tov, pf: t.pf + p.pf,
    }),
    emptyTeam(),
  );
}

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

  const sides = { US: new Map<number, PlayerBox>(), OPP: new Map<number, PlayerBox>() };
  const get = (team: 'US' | 'OPP', id: number) => {
    const box = sides[team];
    let line = box.get(id);
    if (!line) box.set(id, (line = empty(id)));
    return line;
  };

  const court = { US: [] as number[], OPP: [] as number[] };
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
      for (const id of court.US) get('US', id).min += clock - to;
      for (const id of court.OPP) get('OPP', id).min += clock - to;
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
          get(e.team, e.playerId);
          court[e.team] = court[e.team].filter((id) => id !== e.otherPlayerId && id !== e.playerId);
          court[e.team].push(e.playerId);
          plays.push(line(e, null, 0, us, opp));
        }
        break;
      default: {
        if (!STAT_TYPES.has(e.type)) break;
        creditTo(e.clockSeconds);
        const points = POINTS[e.type] ?? 0;
        const id = e.playerId ?? UNKNOWN;
        // Our stats always have a player; an opponent stat without one goes to the "unknown" line.
        if (e.team === 'OPP' || e.playerId !== null) {
          addStat(get(e.team, id), e.type, points);
          const assist = assistFor.get(e.clientId);
          if (assist !== undefined) get(e.team, assist).ast += 1;
        }
        if (e.team === 'OPP') opp += points;
        else us += points;
        if (points > 0) {
          const signed = e.team === 'OPP' ? -points : points;
          for (const pid of court.US) get('US', pid).plusMinus += signed;
          for (const pid of court.OPP) get('OPP', pid).plusMinus -= signed;
          const ps = periodScores.get(e.period) ?? { us: 0, opp: 0 };
          if (e.team === 'OPP') ps.opp += points;
          else ps.us += points;
          periodScores.set(e.period, ps);
        }
        plays.push(line(e, assistFor.get(e.clientId) ?? null, points, us, opp));
      }
    }
  }

  const order = (a: PlayerBox, b: PlayerBox) =>
    (a.playerId === UNKNOWN ? 1 : 0) - (b.playerId === UNKNOWN ? 1 : 0) || b.min - a.min || b.pts - a.pts;
  const players = [...sides.US.values()].sort(order);
  const oppPlayers = [...sides.OPP.values()].sort(order);
  const lastPeriod = Math.max(period, ...periodScores.keys(), 1);
  const periods = Array.from({ length: Math.max(4, lastPeriod) }, (_, i) => ({
    period: i + 1,
    us: periodScores.get(i + 1)?.us ?? 0,
    opp: periodScores.get(i + 1)?.opp ?? 0,
  }));

  return {
    players,
    team: teamTotals(players),
    oppPlayers,
    oppTeam: teamTotals(oppPlayers),
    usScore: us,
    oppScore: opp,
    periods,
    plays: plays.reverse(),
    onCourt: court.US,
    oppOnCourt: court.OPP,
    period,
    clockSeconds: clock,
  };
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

// True when the opponent's players were tracked by jersey. Games where only their score was tapped in
// have just an "unidentified" line with made shots, which would make their shooting look perfect.
export function tracksOpponent(box: Pick<BoxScore, 'oppPlayers'>): boolean {
  return box.oppPlayers.some((p) => p.playerId !== UNKNOWN);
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
