import { describe, expect, it } from '@jest/globals';

import { insightsFor } from '../insights';
import { awards, efficiency, zero, type GameLine, type PlayerSeason, type SeasonSummary, type Totals } from '../season';

function totals(t: Partial<Totals>): Totals {
  return { ...zero(), ...t };
}

function game(t: Partial<Totals>, i: number): GameLine {
  return { ...totals(t), fixtureId: i, opponent: `Opponent ${i}`, startsAt: `2026-11-0${i}T15:00:00Z`, teamScore: 70, opponentScore: 65 };
}

function player(id: number, position: string, gamesPlayed: Partial<Totals>[]): PlayerSeason {
  const t = zero();
  for (const g of gamesPlayed) for (const [k, v] of Object.entries(g)) t[k as keyof Totals] += v as number;
  return { player: { id, name: `Player ${id}`, position, jersey: id, active: true }, gp: gamesPlayed.length, totals: t, games: gamesPlayed.map(game) };
}

function season(players: PlayerSeason[], gamesCount = 3): SeasonSummary {
  return {
    games: Array.from({ length: gamesCount }, (_, i) => ({ fixtureId: i, opponent: 'X', startsAt: '', us: 70, opp: 60, won: true, totals: zero() })),
    players, wins: gamesCount, losses: 0, draws: 0, totals: zero(), oppPoints: 0, oppTotals: zero(), oppTrackedGames: 0, me: null,
  };
}

const quiet = (n: number) => player(n, 'SMALL_FORWARD', [{ pts: 6, fgm: 3, fga: 6, min: 900 }, { pts: 6, fgm: 3, fga: 6, min: 900 }, { pts: 6, fgm: 3, fga: 6, min: 900 }]);

describe('performance insights', () => {
  it('flags poor free throws with drills and the evidence', () => {
    const p = player(1, 'POINT_GUARD', [{ ftm: 3, fta: 7, min: 1500 }, { ftm: 2, fta: 6, min: 1500 }, { ftm: 4, fta: 6, min: 1500 }]);
    const ft = insightsFor(p, season([p, quiet(2)])).find((i) => i.id === 'ft');
    expect(ft?.kind).toBe('work-on');
    expect(ft?.why).toBe('Free throws: 9 of 19 (47%) over 3 games');
    expect(ft?.drills.map((d) => d.name)).toContain('Free-throw routine');
  });

  it('needs enough attempts before judging', () => {
    const p = player(1, 'POINT_GUARD', [{ ftm: 0, fta: 2, min: 1500 }]);
    expect(insightsFor(p, season([p])).find((i) => i.id === 'ft')).toBeUndefined();
  });

  it('spots foul trouble from a foul-out', () => {
    const p = player(1, 'CENTRE', [{ pf: 5, oreb: 3, dreb: 5, min: 1200 }, { pf: 2, oreb: 2, dreb: 6, min: 1500 }]);
    const fouls = insightsFor(p, season([p])).find((i) => i.id === 'fouls');
    expect(fouls?.why).toContain('Fouled out of 1 game');
  });

  it('tells a big man to rebound more', () => {
    const p = player(1, 'CENTRE', [{ dreb: 2, min: 1200 }, { dreb: 3, min: 1200 }]);
    expect(insightsFor(p, season([p])).map((i) => i.id)).toContain('reb');
  });

  it('recognises a go-to scorer and an accurate shooter who should shoot more', () => {
    const p = player(1, 'SHOOTING_GUARD', [
      { pts: 40, fgm: 15, fga: 26, tpm: 4, tpa: 7, ftm: 6, fta: 7, min: 2100 },
      { pts: 22, fgm: 8, fga: 17, tpm: 2, tpa: 3, ftm: 4, fta: 4, min: 2000 },
      { pts: 18, fgm: 7, fga: 15, tpm: 1, tpa: 2, ftm: 3, fta: 4, min: 1900 },
    ]);
    const ids = insightsFor(p, season([p, quiet(2), quiet(3)])).map((i) => i.id);
    expect(ids).toContain('scorer');
    expect(ids).toContain('3pt-more');
    expect(insightsFor(p, season([p, quiet(2), quiet(3)])).find((i) => i.id === 'scorer')?.why).toContain('season high 40');
  });

  it('flags turnovers that outnumber assists', () => {
    const p = player(1, 'POINT_GUARD', [{ ast: 2, tov: 4, min: 1500 }, { ast: 1, tov: 3, min: 1500 }]);
    expect(insightsFor(p, season([p])).find((i) => i.id === 'tov')?.title).toBe('Ball security');
  });

  it('gives at most three of each kind, work-ons first', () => {
    const p = player(1, 'CENTRE', [
      { pts: 30, fgm: 8, fga: 25, ftm: 4, fta: 12, tpm: 1, tpa: 9, tov: 5, ast: 1, pf: 5, dreb: 1, min: 1800 },
      { pts: 28, fgm: 8, fga: 24, ftm: 2, fta: 10, tpm: 1, tpa: 8, tov: 4, ast: 1, pf: 4, dreb: 2, min: 1800 },
    ]);
    const list = insightsFor(p, season([p, quiet(2)], 2));
    expect(list.filter((i) => i.kind === 'work-on').length).toBeLessThanOrEqual(3);
    expect(list[0].kind).toBe('work-on');
  });
});

describe('season awards', () => {
  it('names the MVP by efficiency and the top scorer', () => {
    const star = player(1, 'POINT_GUARD', [{ pts: 30, fgm: 12, fga: 20, ast: 8, dreb: 5, min: 2000 }, { pts: 25, fgm: 10, fga: 18, ast: 6, dreb: 4, min: 2000 }]);
    const shooter = player(2, 'SHOOTING_GUARD', [{ pts: 12, fgm: 4, fga: 9, tpm: 4, tpa: 7, min: 1500 }, { pts: 9, fgm: 3, fga: 7, tpm: 3, tpa: 5, min: 1500 }]);
    const list = awards(season([star, shooter], 2));
    expect(list.find((a) => a.id === 'mvp')?.ps.player.id).toBe(1);
    expect(list.find((a) => a.id === 'scorer')?.value).toBe('27.5');
    expect(list.find((a) => a.id === 'sharpshooter')?.ps.player.id).toBe(2);
  });

  it('works out efficiency from the box score', () => {
    expect(efficiency(totals({ pts: 20, oreb: 2, dreb: 6, ast: 5, stl: 2, blk: 1, fgm: 8, fga: 15, ftm: 4, fta: 5, tov: 3 }))).toBe(20 + 8 + 5 + 2 + 1 - 7 - 1 - 3);
  });
});
