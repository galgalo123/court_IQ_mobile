import { describe, expect, it } from '@jest/globals';

import type { ServerGameEvent } from '@/lib/api';

import { formatBytes, linkSource, youtubeId } from '../footage';
import { avg, avgMinutes, buildSeason, outcome, pctValue, signed } from '../season';

let seq = 0;
function e(type: string, team: 'US' | 'OPP', playerId: number | null): ServerGameEvent {
  seq += 1;
  return { clientId: `s${seq}`, seq, type, team, playerId, otherPlayerId: null, refClientId: null, period: 1, clockSeconds: 600, recordedAt: null };
}

const players = [
  { id: 1, name: 'Amani Otieno', position: 'CENTRE', jersey: 7, active: true },
  { id: 2, name: 'Baraka Mwangi', position: 'POINT_GUARD', jersey: 5, active: true },
];

function game(fixtureId: number, startsAt: string, us: number, them: number, events: ServerGameEvent[]) {
  return { fixtureId, opponent: 'Ulinzi', leagueId: 'kusa', homeAway: 'HOME' as const, startsAt, teamScore: us, opponentScore: them, events };
}

describe('season statistics', () => {
  const season = buildSeason({
    myRosterPlayerId: 2,
    players,
    games: [
      game(2, '2026-11-20T15:00:00Z', 60, 60, [e('SUB', 'US', 1), e('FG2_MADE', 'US', 1)]),
      game(1, '2026-11-10T15:00:00Z', 70, 65, [e('SUB', 'US', 1), e('SUB', 'US', 2), e('FG3_MADE', 'US', 1), e('FG2_MADE', 'US', 2)]),
      game(3, '2026-11-30T15:00:00Z', 50, 58, [e('SUB', 'US', 2), e('FT_MADE', 'US', 2)]),
    ],
  });

  it('counts wins, losses and draws', () => {
    expect([season.wins, season.losses, season.draws]).toEqual([1, 1, 1]);
  });

  it('orders games oldest first', () => {
    expect(season.games.map((g) => g.fixtureId)).toEqual([1, 2, 3]);
  });

  it('adds up each player only for games they played', () => {
    const amani = season.players.find((p) => p.player.id === 1)!;
    expect(amani.gp).toBe(2);
    expect(amani.totals.pts).toBe(5);
    expect(season.me?.player.id).toBe(2);
    expect(season.me?.totals.pts).toBe(3);
  });

  it('does not count score-only games as tracked opponent stats', () => {
    expect(season.oppTrackedGames).toBe(0);
  });
});

describe('number formatting', () => {
  it('formats averages, minutes, percentages and signs', () => {
    expect(avg(29, 2)).toBe('14.5');
    expect(avg(5, 0)).toBe('0.0');
    expect(avgMinutes(1830, 2)).toBe('15:15');
    expect(pctValue(1, 3)).toBe(33);
    expect(signed(4)).toBe('+4.0');
    expect(outcome(70, 70)).toBe('D');
  });
});

describe('game film links', () => {
  it('recognises the usual YouTube link shapes', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=aBcDeFgHiJk')).toBe('aBcDeFgHiJk');
    expect(youtubeId('https://youtu.be/aBcDeFgHiJk?t=30')).toBe('aBcDeFgHiJk');
    expect(youtubeId('https://www.youtube.com/live/aBcDeFgHiJk')).toBe('aBcDeFgHiJk');
    expect(youtubeId('https://vimeo.com/123')).toBeNull();
  });

  it('names where a link goes and formats file sizes', () => {
    expect(linkSource('https://drive.google.com/file/d/x')).toBe('Google Drive');
    expect(linkSource('https://www.hudl.com/video/1')).toBe('Hudl');
    expect(formatBytes(1.5 * 1024 ** 3)).toBe('1.5 GB');
    expect(formatBytes(300 * 1024 ** 2)).toBe('300 MB');
  });
});
