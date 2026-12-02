import { useEffect, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { getProfileOnServer, type ProfileResult } from '@/lib/api';

// The signed-in user's playing details. `loading` is true until the server answers.
export function useProfile() {
  const { user } = useAuth();
  const userId = user?.serverId;
  const [result, setResult] = useState<{ userId: number; profile: ProfileResult | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    getProfileOnServer(userId)
      .then((profile) => current && setResult({ userId, profile }))
      .catch(() => current && setResult({ userId, profile: null }));
    return () => {
      current = false;
    };
  }, [userId]);

  const loaded = result !== null && result.userId === userId;
  return { profile: loaded ? result.profile : null, loading: !!userId && !loaded };
}
