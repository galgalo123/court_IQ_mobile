import { saveOpponentLineupOnServer, uploadEventsOnServer } from '@/lib/api';

import { opponentEntries } from './gameReducer';

import { clearGame, listSavedGames, saveGame } from './storage';
import type { SyncEvent } from './types';

const BATCH = 200;

// Games open on the live screen sync themselves; the background syncer leaves them alone.
export const openGames = new Set<number>();

export type SyncStatus = 'synced' | 'syncing' | 'waiting' | 'offline';

// Uploads the oldest waiting events. Returns the ids the server has dealt with (stored, already stored,
// or rejected as invalid), which can be removed from the outbox. Throws if the server can't be reached.
export async function uploadBatch(fixtureId: number, userId: number, outbox: SyncEvent[]) {
  const batch = outbox.slice(0, BATCH);
  const result = await uploadEventsOnServer(fixtureId, userId, batch);
  const done = [...result.accepted, ...result.rejected.map((r) => r.clientId).filter((c): c is string => !!c)];
  return { done, rejected: result.rejected, result };
}

// Uploads saved games that aren't open on screen, for example a game that was exited or ended while
// offline. Finished games that are fully synced are removed from the phone.
export async function syncSavedGames(userId: number): Promise<void> {
  const games = await listSavedGames();
  for (const game of games) {
    if (openGames.has(game.fixtureId)) continue;
    let state = game;
    try {
      while (state.outbox.length > 0) {
        const { done } = await uploadBatch(state.fixtureId, userId, state.outbox);
        if (done.length === 0) break;
        const set = new Set(done);
        state = { ...state, outbox: state.outbox.filter((e) => !set.has(e.clientId)) };
        if (openGames.has(state.fixtureId)) break; // reopened meanwhile: let the screen take over
        await saveGame(state);
      }
      if ((state.oppVersion ?? 0) > (state.oppSavedVersion ?? 0) && !openGames.has(state.fixtureId)) {
        await saveOpponentLineupOnServer(state.fixtureId, userId, opponentEntries(state));
        state = { ...state, oppSavedVersion: state.oppVersion };
        await saveGame(state);
      }
      const oppBehind = (state.oppVersion ?? 0) > (state.oppSavedVersion ?? 0);
      if (state.ended && state.outbox.length === 0 && !oppBehind && !openGames.has(state.fixtureId)) await clearGame(state.fixtureId);
    } catch {
      // Offline or server down: try again on the next round.
    }
  }
}
