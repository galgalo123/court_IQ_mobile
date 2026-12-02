import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { buildSeason } from '@/features/season';
import { getSeasonOnServer, type Season } from '@/lib/api';

// The team's season, rebuilt from the recorded games every time the screen comes into view.
export function useSeason() {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [season, setSeason] = useState<Season | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setSeason(await getSeasonOnServer(teamId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the season.');
    }
  }, [teamId, userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const summary = useMemo(() => (season ? buildSeason(season) : null), [season]);
  return { summary, error, reload };
}
