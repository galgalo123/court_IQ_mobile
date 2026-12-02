import { AppTabs } from '@/components/app-tabs';

export default function TabLayout() {
  return (
    <AppTabs
      tabs={[
        { name: 'index', label: 'Home', sf: 'house.fill', md: 'home' },
        { name: 'players', label: 'Players', sf: 'person.3.fill', md: 'group' },
        { name: 'records', label: 'Records', sf: 'doc.text.fill', md: 'description' },
        { name: 'availability', label: 'Availability', sf: 'checkmark.circle.fill', md: 'check_circle' },
        { name: 'profile', label: 'Profile', sf: 'person.crop.circle.fill', md: 'person' },
      ]}
    />
  );
}
