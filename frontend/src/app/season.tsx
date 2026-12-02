import { router } from 'expo-router';

import { IconButton } from '@/components/kit';
import { TeamSeasonScreen } from '@/components/team-season';
import { useAuth } from '@/contexts/auth-context';

// The team's season stats, opened from the manager's and players' screens.
export default function SeasonRoute() {
  const { user } = useAuth();
  return (
    <TeamSeasonScreen
      kicker={user ? user.team.name.toUpperCase() : 'TEAM'}
      right={<IconButton icon="arrow-back" accessibilityLabel="Back" onPress={() => router.back()} />}
    />
  );
}
