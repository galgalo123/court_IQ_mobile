import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { APP_ROLE, type Role } from '@/features/roles';
import type { Team } from '@/features/team';
import { getMeOnServer, onSessionExpired, setAuthToken, signOutOnServer, toAppTeam } from '@/lib/api';

// approved is false for a coach or team doctor the manager hasn't let in yet.
export type Account = { name: string; email: string; role: Role; serverId: number; approved: boolean };
export type User = Account & { team: Team };

type AuthValue = {
  user: User | null;
  // False until the saved session has been read from the phone, so the app doesn't flash the sign-in screen.
  ready: boolean;
  signIn: (user: User, token: string) => void;
  signOut: () => void;
  // Replaces the team in the session after the manager edits it.
  updateTeam: (team: Team) => void;
  // Asks the server for the latest role, team and approval (for example after the manager approves a coach).
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

const TOKEN_KEY = 'courtiq.token';
const USER_KEY = 'courtiq.user';

// The token goes in the phone's secure keychain. The web version has no keychain, so it uses browser storage.
const tokenStore = {
  get: () => (Platform.OS === 'web' ? AsyncStorage.getItem(TOKEN_KEY) : SecureStore.getItemAsync(TOKEN_KEY)),
  set: (value: string) =>
    Platform.OS === 'web' ? AsyncStorage.setItem(TOKEN_KEY, value) : SecureStore.setItemAsync(TOKEN_KEY, value),
  clear: () => (Platform.OS === 'web' ? AsyncStorage.removeItem(TOKEN_KEY) : SecureStore.deleteItemAsync(TOKEN_KEY)),
};

function save(user: User | null) {
  (user ? AsyncStorage.setItem(USER_KEY, JSON.stringify(user)) : AsyncStorage.removeItem(USER_KEY)).catch(() => {});
}

// Stays signed in between app launches. The session is kept on the phone, so the app opens straight to
// the right tabs even with no signal, then checks with the server in the background.
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    save(null);
    tokenStore.clear().catch(() => {});
  }, []);

  const refresh = useCallback(async () => {
    const me = await getMeOnServer();
    const team = me.team ? toAppTeam(me.team) : null;
    setUser((current) => {
      if (!current) return current;
      const next: User = {
        ...current,
        name: me.name,
        email: me.email,
        role: APP_ROLE[me.role] ?? current.role,
        approved: me.approved,
        team: team ?? current.team,
      };
      save(next);
      return next;
    });
  }, []);

  // Read the saved session once, when the app opens.
  useEffect(() => {
    let cancelled = false;
    Promise.all([tokenStore.get(), AsyncStorage.getItem(USER_KEY)])
      .then(([token, raw]) => {
        if (cancelled || !token || !raw) return;
        const saved = JSON.parse(raw) as User;
        setAuthToken(token);
        // Sessions saved before approval existed have no approved field; the server check below settles it.
        setUser({ ...saved, approved: saved.approved ?? true });
        refresh().catch(() => {}); // no signal: keep the saved session
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  // The server rejected the saved login (expired, or the person was removed from the team).
  useEffect(() => {
    onSessionExpired(clear);
    return () => onSessionExpired(null);
  }, [clear]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      signIn: (next, token) => {
        setAuthToken(token);
        setUser(next);
        save(next);
        tokenStore.set(token).catch(() => {});
      },
      signOut: () => {
        signOutOnServer().catch(() => {});
        clear();
      },
      updateTeam: (team) =>
        setUser((current) => {
          if (!current) return current;
          const next = { ...current, team };
          save(next);
          return next;
        }),
      refresh,
    }),
    [user, ready, clear, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
