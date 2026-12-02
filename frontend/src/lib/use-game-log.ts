import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { getGameLogOnServer, getLineupOnServer, getOpponentLineupOnServer, type GameLog, type LineupPlayer, type OpponentEntry } from '@/lib/api';

const LIVE_REFRESH_MS = 5000;

// A game's event log and both line-ups. While the game is live it refreshes every few seconds, so players and
// staff can follow along.
export function useGameLog(fixtureId: number) {
  const { user } = useAuth();
  const userId = user?.serverId;
  const [log, setLog] = useState<GameLog | null>(null);
  const [lineup, setLineup] = useState<LineupPlayer[]>([]);
  const [opponents, setOpponents] = useState<OpponentEntry[]>([]);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!userId || !fixtureId) return null;
    try {
      const [nextLog, nextLineup, nextOpp] = await Promise.all([
        getGameLogOnServer(fixtureId, userId),
        getLineupOnServer(fixtureId, userId),
        getOpponentLineupOnServer(fixtureId, userId).catch(() => null),
      ]);
      setLog(nextLog);
      setLineup(nextLineup);
      if (nextOpp) setOpponents(nextOpp.players);
      setError('');
      setUpdatedAt(Date.now());
      return nextLog;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the game.');
      return null;
    }
  }, [fixtureId, userId]);

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      let active = true;
      const tick = async () => {
        const next = await load();
        if (active && next?.status === 'LIVE') timer = setTimeout(tick, LIVE_REFRESH_MS);
      };
      tick();
      return () => {
        active = false;
        if (timer) clearTimeout(timer);
      };
    }, [load]),
  );

  return { log, lineup, opponents, error, updatedAt, reload: load };
}
