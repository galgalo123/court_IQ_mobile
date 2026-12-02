import { router } from 'expo-router';

import type { Fixture } from '@/lib/api';

// Opens a game's live score and box score.
export function openGame(fixtureId: number) {
  router.push({ pathname: '/game/[id]', params: { id: String(fixtureId) } });
}

// Games with something to show: being recorded now, or finished.
export function hasGameView(f: Pick<Fixture, 'status'>) {
  return f.status === 'LIVE' || f.status === 'FINAL';
}
