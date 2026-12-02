import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GameState } from './types';

// Live games are saved on the phone after every recorded action, so nothing is lost if the app closes,
// the phone restarts or there is no connection. A game is removed once it has ended and fully synced.
const PREFIX = 'courtiq.game.';

export async function saveGame(state: GameState): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + state.fixtureId, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: the game keeps working in memory and syncing.
  }
}

export async function loadGame(fixtureId: number): Promise<GameState | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + fixtureId);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

export async function clearGame(fixtureId: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFIX + fixtureId);
  } catch {
    // Nothing to do: it will be tried again next time.
  }
}

export async function listSavedGames(): Promise<GameState[]> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    const pairs = await AsyncStorage.multiGet(keys);
    return pairs.flatMap(([, raw]) => {
      if (!raw) return [];
      try {
        return [JSON.parse(raw) as GameState];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}
