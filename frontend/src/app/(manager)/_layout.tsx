import { AppTabs } from '@/components/app-tabs';
import { useBackgroundSync } from '@/lib/use-background-sync';

export default function TabLayout() {
  // The manager records games, so their phone keeps uploading any saved game in the background.
  useBackgroundSync();

  return (
    <AppTabs
      tabs={[
        { name: 'index', label: 'Home', sf: 'house.fill', md: 'home' },
        { name: 'games', label: 'Fixtures', sf: 'calendar', md: 'calendar_today' },
        { name: 'live', label: 'Live', sf: 'record.circle', md: 'sports_basketball' },
        { name: 'players', label: 'Team', sf: 'person.3.fill', md: 'group' },
        { name: 'profile', label: 'Profile', sf: 'person.crop.circle.fill', md: 'person' },
      ]}
    />
  );
}
