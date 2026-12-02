import { AppTabs } from '@/components/app-tabs';

export default function TabLayout() {
  return (
    <AppTabs
      tabs={[
        { name: 'index', label: 'Home', sf: 'house.fill', md: 'home' },
        { name: 'team', label: 'Team', sf: 'person.3.fill', md: 'group' },
        { name: 'performance', label: 'Stats', sf: 'chart.bar.fill', md: 'bar_chart' },
        { name: 'medical', label: 'Health', sf: 'cross.case.fill', md: 'medical_services' },
        { name: 'profile', label: 'Profile', sf: 'person.crop.circle.fill', md: 'person' },
      ]}
    />
  );
}
