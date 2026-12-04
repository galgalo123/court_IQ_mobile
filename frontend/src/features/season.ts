import { buildBoxScore, tracksOpponent, type PlayerBox } from '@/features/game/boxscore';
import type { Season, SeasonGame, SeasonPlayer } from '@/lib/api';

// Season numbers built from every game the team recorded live. Each game goes through the same box score
// code as the live view, so a player's season line always adds up to their box scores.

export type Totals = Omit<PlayerBox, 'playerId'>;

export type GameLine = Totals & {
  fixtureId: number;
  opponent: string;
  startsAt: string;
  teamScore: number;
  opponentScore: number;
};

export type PlayerSeason = {
  player: SeasonPlayer;
  gp: number;
  totals: Totals;
  games: GameLine[]; // oldest first
};

export type TeamGame = {
  fixtureId: number;
  opponent: string;
  startsAt: string;
  us: number;
  opp: number;
  won: boolean;
  totals: Totals;
};

export type SeasonSummary = {
  games: TeamGame[]; // oldest first
  players: PlayerSeason[]; // only players who got on court, most points first
  wins: number;
  losses: number;
  draws: number; // a recorded game can end level if the manager ends it early
  totals: Totals;
  oppPoints: number;
  // What opponents did against us, from games where their players were tracked.
  oppTotals: Totals;
  oppTrackedGames: number;
  me: PlayerSeason | null;
};

export const zero = (): Totals => ({
  min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
  oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, plusMinus: 0,
});

const KEYS = Object.keys(zero()) as (keyof Totals)[];

function add(into: Totals, line: Totals) {
  for (const k of KEYS) into[k] += line[k];
}

// A player counts as having played if they were on court or recorded anything.
function played(line: PlayerBox) {
  return line.min > 0 || line.pts + line.fga + line.fta + line.oreb + line.dreb + line.ast + line.stl + line.blk + line.tov + line.pf > 0;
}

export function buildSeason(season: Season): SeasonSummary {
  const games = [...season.games].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const byPlayer = new Map<number, PlayerSeason>();
  const known = new Map(season.players.map((p) => [p.id, p]));
  const teamGames: TeamGame[] = [];
  const totals = zero();
  let oppPoints = 0;
  const oppTotals = zero();
  let oppTrackedGames = 0;

  for (const g of games) {
    const box = buildBoxScore(g.events);
    const teamTotals = zero();
    for (const line of box.players) {
      if (!played(line)) continue;
      const { playerId, ...stats } = line;
      add(teamTotals, { ...stats, min: 0, plusMinus: 0 });
      let ps = byPlayer.get(playerId);
      if (!ps) {
        const player = known.get(playerId) ?? { id: playerId, name: 'Former player', position: null, jersey: null, active: false };
        byPlayer.set(playerId, (ps = { player, gp: 0, totals: zero(), games: [] }));
      }
      ps.gp += 1;
      add(ps.totals, stats);
      ps.games.push({ ...stats, ...gameInfo(g) });
    }
    if (tracksOpponent(box)) {
      oppTrackedGames += 1;
      add(oppTotals, { ...box.oppTeam, min: 0, plusMinus: 0 });
    }
    teamTotals.plusMinus = g.teamScore - g.opponentScore;
    add(totals, teamTotals);
    oppPoints += g.opponentScore;
    teamGames.push({
      fixtureId: g.fixtureId,
      opponent: g.opponent,
      startsAt: g.startsAt,
      us: g.teamScore,
      opp: g.opponentScore,
      won: g.teamScore > g.opponentScore,
      totals: teamTotals,
    });
  }

  const players = [...byPlayer.values()].sort((a, b) => b.totals.pts / b.gp - a.totals.pts / a.gp);
  const me = season.myRosterPlayerId === null ? null : byPlayer.get(season.myRosterPlayerId) ?? null;
  return {
    games: teamGames,
    players,
    wins: teamGames.filter((g) => g.won).length,
    losses: teamGames.filter((g) => g.us < g.opp).length,
    draws: teamGames.filter((g) => g.us === g.opp).length,
    totals,
    oppPoints,
    oppTotals,
    oppTrackedGames,
    me,
  };
}

function gameInfo(g: SeasonGame) {
  return { fixtureId: g.fixtureId, opponent: g.opponent, startsAt: g.startsAt, teamScore: g.teamScore, opponentScore: g.opponentScore };
}

export type Outcome = 'W' | 'L' | 'D';

export function outcome(us: number, opp: number): Outcome {
  return us > opp ? 'W' : us < opp ? 'L' : 'D';
}

export const rebounds = (t: Pick<Totals, 'oreb' | 'dreb'>) => t.oreb + t.dreb;

// A per-game average with one decimal, e.g. 14.8.
export function avg(total: number, games: number): string {
  return games === 0 ? '0.0' : (total / games).toFixed(1);
}

// Average minutes as m:ss.
export function avgMinutes(seconds: number, games: number): string {
  if (games === 0) return '0:00';
  const s = Math.round(seconds / games);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

// A whole-number shooting percentage, or 0 with no attempts (for meters).
export function pctValue(made: number, attempts: number): number {
  return attempts === 0 ? 0 : Math.round((made / attempts) * 100);
}

export function signed(n: number, digits = 1): string {
  const v = n.toFixed(digits);
  return n > 0 ? `+${v}` : v;
}

export type StatKey = 'pts' | 'reb' | 'ast' | 'stl' | 'blk';

export const STAT_LABEL: Record<StatKey, string> = { pts: 'Points', reb: 'Rebounds', ast: 'Assists', stl: 'Steals', blk: 'Blocks' };

export function statOf(t: Totals, key: StatKey): number {
  return key === 'reb' ? rebounds(t) : t[key];
}

// The best per-game average for a stat, among players with at least half the team's games
// (or everyone early in the season).
export function leader(summary: SeasonSummary, key: StatKey): { ps: PlayerSeason; value: number } | null {
  const minGames = summary.games.length >= 4 ? Math.ceil(summary.games.length / 2) : 1;
  let best: { ps: PlayerSeason; value: number } | null = null;
  for (const ps of summary.players) {
    if (ps.gp < minGames) continue;
    const value = statOf(ps.totals, key) / ps.gp;
    if (value > 0 && (!best || value > best.value)) best = { ps, value };
  }
  return best;
}

// A player's best single game for a stat.
export function seasonHigh(ps: PlayerSeason, key: StatKey): GameLine | null {
  let best: GameLine | null = null;
  for (const g of ps.games) if (!best || statOf(g, key) > statOf(best, key)) best = g;
  return best && statOf(best, key) > 0 ? best : null;
}

// A short label for a chart axis: the first three letters of the opponent.
export function shortName(opponent: string): string {
  return opponent.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || '—';
}

export type Award = { id: string; title: string; ps: PlayerSeason; value: string; detail: string };

// Efficiency, the classic box-score summary: points + rebounds + assists + steals + blocks, minus missed
// shots and turnovers.
export function efficiency(t: Totals): number {
  return t.pts + rebounds(t) + t.ast + t.stl + t.blk - (t.fga - t.fgm) - (t.fta - t.ftm) - t.tov;
}

// Season awards, among players with at least half the team's games (everyone early in the season).
export function awards(summary: SeasonSummary): Award[] {
  const minGames = summary.games.length >= 4 ? Math.ceil(summary.games.length / 2) : 1;
  const eligible = summary.players.filter((p) => p.gp >= minGames);
  const best = (score: (p: PlayerSeason) => number, ok: (p: PlayerSeason) => boolean = () => true) => {
    let top: PlayerSeason | null = null;
    for (const p of eligible) if (ok(p) && score(p) > 0 && (!top || score(p) > score(top))) top = p;
    return top;
  };
  const list: Award[] = [];
  const add = (id: string, title: string, ps: PlayerSeason | null, value: (p: PlayerSeason) => string, detail: (p: PlayerSeason) => string) => {
    if (ps) list.push({ id, title, ps, value: value(ps), detail: detail(ps) });
  };
  add('mvp', 'Most valuable player', best((p) => efficiency(p.totals) / p.gp), (p) => avg(efficiency(p.totals), p.gp), () => 'efficiency a game');
  add('scorer', 'Top scorer', best((p) => p.totals.pts / p.gp), (p) => avg(p.totals.pts, p.gp), () => 'points a game');
  add('playmaker', 'Playmaker', best((p) => p.totals.ast / p.gp), (p) => avg(p.totals.ast, p.gp), () => 'assists a game');
  add('glass', 'Glass cleaner', best((p) => rebounds(p.totals) / p.gp), (p) => avg(rebounds(p.totals), p.gp), () => 'rebounds a game');
  add('defender', 'Defensive player', best((p) => (p.totals.stl + p.totals.blk) / p.gp), (p) => avg(p.totals.stl + p.totals.blk, p.gp), () => 'steals + blocks a game');
  add('sharpshooter', 'Sharpshooter', best((p) => p.totals.tpm / p.totals.tpa, (p) => p.totals.tpa >= 10), (p) => `${pctValue(p.totals.tpm, p.totals.tpa)}%`, (p) => `from three (${p.totals.tpm}/${p.totals.tpa})`);
  return list;
}
