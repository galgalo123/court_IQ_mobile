import { AppTabs } from '@/components/app-tabs';

export default function TabLayout() {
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
