import { AppTabs } from '@/components/app-tabs';

export default function TabLayout() {
  return (
    <AppTabs
      tabs={[
        { name: 'index', label: 'Home', sf: 'house.fill', md: 'home' },
        { name: 'games', label: 'Games', sf: 'calendar', md: 'calendar_today' },
        { name: 'team', label: 'Team', sf: 'person.3.fill', md: 'group' },
        { name: 'analytics', label: 'Analytics', sf: 'chart.xyaxis.line', md: 'analytics' },
        { name: 'profile', label: 'Profile', sf: 'person.crop.circle.fill', md: 'person' },
      ]}
    />
  );
}
