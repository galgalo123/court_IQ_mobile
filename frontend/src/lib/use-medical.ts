import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { getAvailabilityOnServer, getInjuriesOnServer, type Availability, type Injury } from '@/lib/api';

// Who is available, for everyone on the team. Body parts are only filled in for staff.
export function useAvailability() {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [availability, setAvailability] = useState<Availability[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setAvailability(await getAvailabilityOnServer(teamId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load availability.');
    }
  }, [teamId, userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { availability, error, reload };
}

// The team doctor's full records.
export function useInjuries() {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [injuries, setInjuries] = useState<Injury[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setInjuries(await getInjuriesOnServer(teamId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load medical records.');
    }
  }, [teamId, userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { injuries, error, reload };
}
