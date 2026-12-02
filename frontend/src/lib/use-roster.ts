import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { getRosterOnServer, type RosterPlayer } from '@/lib/api';

// The team's playing roster, reloaded whenever the screen comes into view.
export function useRoster() {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [roster, setRoster] = useState<RosterPlayer[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setRoster(await getRosterOnServer(teamId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the roster.');
    }
  }, [teamId, userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { roster, error, reload };
}
