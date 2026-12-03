import { describe, expect, it } from '@jest/globals';

import type { ServerGameEvent } from '@/lib/api';

import { buildBoxScore, pct, tracksOpponent, trueShooting, UNKNOWN } from '../boxscore';

// The box score is built from the server's event log, the same way for a live or finished game.
let seq = 0;
function e(type: string, team: 'US' | 'OPP', playerId: number | null, extra: Partial<ServerGameEvent> = {}): ServerGameEvent {
  seq += 1;
  return { clientId: `c${seq}`, seq, type, team, playerId, otherPlayerId: null, refClientId: null, period: 1, clockSeconds: 600, recordedAt: null, ...extra };
}

describe('box score', () => {
  it('adds up points and shooting for both teams', () => {
    const box = buildBoxScore([
      e('SUB', 'US', 1), e('SUB', 'OPP', 23),
      e('FG2_MADE', 'US', 1), e('FG3_MISS', 'US', 1), e('FT_MADE', 'US', 1),
      e('FG3_MADE', 'OPP', 23), e('FT_MISS', 'OPP', null),
    ]);
    const p1 = box.players.find((p) => p.playerId === 1)!;
    expect(p1).toMatchObject({ pts: 3, fgm: 1, fga: 2, tpa: 1, ftm: 1, fta: 1 });
    expect(box.oppTeam.pts).toBe(3);
    expect(box.oppPlayers.find((p) => p.playerId === UNKNOWN)?.fta).toBe(1);
  });

  it('only counts an assist while its basket still stands', () => {
    const basket = e('FG2_MADE', 'US', 1);
    const kept = buildBoxScore([e('SUB', 'US', 1), e('SUB', 'US', 2), basket, e('ASSIST', 'US', 2, { refClientId: basket.clientId })]);
    expect(kept.players.find((p) => p.playerId === 2)?.ast).toBe(1);
    const undone = buildBoxScore([
      e('SUB', 'US', 1), e('SUB', 'US', 2), basket, e('ASSIST', 'US', 2, { refClientId: basket.clientId }), e('VOID', 'US', null, { refClientId: basket.clientId }),
    ]);
    expect(undone.players.find((p) => p.playerId === 1)?.pts).toBe(0);
    expect(undone.players.find((p) => p.playerId === 2)?.ast ?? 0).toBe(0);
  });

  it('counts every foul type as a personal foul', () => {
    const box = buildBoxScore([e('SUB', 'US', 1), e('FOUL', 'US', 1), e('FOUL_T', 'US', 1), e('FOUL_U', 'US', 1), e('FOUL_D', 'US', 1)]);
    expect(box.players.find((p) => p.playerId === 1)?.pf).toBe(4);
  });

  it('works out minutes from the clock and plus/minus while on court', () => {
    const box = buildBoxScore([
      e('SUB', 'US', 1, { clockSeconds: 600 }),
      e('CLOCK_START', 'US', null, { clockSeconds: 600 }),
      e('FG2_MADE', 'US', 1, { clockSeconds: 540 }),
      e('SUB', 'US', 2, { otherPlayerId: 1, clockSeconds: 480 }),
      e('FG3_MADE', 'OPP', 7, { clockSeconds: 450 }),
      e('CLOCK_STOP', 'US', null, { clockSeconds: 420 }),
    ]);
    const p1 = box.players.find((p) => p.playerId === 1)!;
    const p2 = box.players.find((p) => p.playerId === 2)!;
    expect(p1.min).toBe(120);
    expect(p2.min).toBe(60);
    expect(p1.plusMinus).toBe(2);
    expect(p2.plusMinus).toBe(-3);
  });

  it('knows whether the opponent was tracked by jersey', () => {
    expect(tracksOpponent(buildBoxScore([e('FG2_MADE', 'OPP', null)]))).toBe(false);
    expect(tracksOpponent(buildBoxScore([e('SUB', 'OPP', 12), e('FG2_MADE', 'OPP', 12)]))).toBe(true);
  });
});

describe('percentages', () => {
  it('formats shooting and true shooting', () => {
    expect(pct(0, 0)).toBe('—');
    expect(pct(1, 2)).toBe('50%');
    expect(trueShooting({ pts: 20, fga: 10, fta: 5 })).toBe('82%'); // 20 / (2 × (10 + 0.44 × 5))
  });
});
