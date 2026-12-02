import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/contexts/auth-context';
import { getPhotosOnServer, photoUrl, type PhotoIndex } from '@/lib/api';

type Photos = {
  // Image addresses, or null when there is no photo (the avatar then shows initials).
  user: (userId: number | null | undefined) => string | null;
  roster: (rosterPlayerId: number | null | undefined) => string | null;
  teamLogo: string | null;
  reload: () => Promise<void>;
};

const PhotosContext = createContext<Photos>({ user: () => null, roster: () => null, teamLogo: null, reload: async () => {} });

// Loads which people on the team have a photo, once after sign-in and whenever the app comes back to the
// foreground, so pictures show everywhere without each screen asking the server.
export function PhotosProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const teamId = user?.team.id;
  const userId = user?.serverId;
  const [index, setIndex] = useState<PhotoIndex | null>(null);

  const reload = useCallback(async () => {
    if (!teamId || !userId) return;
    try {
      setIndex(await getPhotosOnServer(teamId, userId));
    } catch {
      // Offline: keep showing what we had, or initials.
    }
  }, [teamId, userId]);

  useEffect(() => {
    if (!teamId || !userId) return;
    let alive = true;
    const load = () =>
      getPhotosOnServer(teamId, userId)
        .then((next) => {
          if (alive) setIndex(next);
        })
        .catch(() => {});
    load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [teamId, userId]);

  const value = useMemo<Photos>(
    () => ({
      user: (id) => (id == null || !teamId ? null : photoUrl(index?.users[String(id)])),
      roster: (id) => (id == null || !teamId ? null : photoUrl(index?.roster[String(id)])),
      teamLogo: teamId ? photoUrl(index?.team) : null,
      reload,
    }),
    [index, reload, teamId],
  );

  return <PhotosContext.Provider value={value}>{children}</PhotosContext.Provider>;
}

export function usePhotos() {
  return useContext(PhotosContext);
}
