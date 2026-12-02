import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { syncSavedGames } from '@/features/game/sync';

const EVERY_MS = 15000;

// Uploads games saved on this phone that aren't open on screen, for example a game ended while offline.
// Runs every few seconds and whenever the app comes back to the foreground.
export function useBackgroundSync() {
  const { user } = useAuth();
  const userId = user?.serverId;

  useEffect(() => {
    if (!userId) return;
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        await syncSavedGames(userId);
      } finally {
        running = false;
      }
    };
    run();
    const id = setInterval(run, EVERY_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [userId]);
}
