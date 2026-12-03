import type { User } from '@/contexts/auth-context';

// Answers collected across the onboarding screens before they're sent to the server.
export const onboarding: {
  manager: {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
    gender?: 'men' | 'women';
    leagueIds?: string[];
    // Filled in when the manager picks their club from the list of known teams.
    teamName?: string;
    city?: string;
  };
  join: { code?: string };
  pending: { code: string; token: string; user: User } | null;
} = { manager: {}, join: {}, pending: null };
