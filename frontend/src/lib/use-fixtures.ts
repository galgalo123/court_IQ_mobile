import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { getFixturesOnServer, type Fixture } from '@/lib/api';

// The team's schedule. Reloads every time the screen comes into view, so changes the manager
// makes on another tab show up straight away.
export function useFixtures() {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [fixtures, setFixtures] = useState<Fixture[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setFixtures(await getFixturesOnServer(teamId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the schedule.');
    }
  }, [teamId, userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { fixtures, error, reload };
}
