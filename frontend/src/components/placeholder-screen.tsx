import { EmptyState, Screen, type IconName } from '@/components/kit';

// For screens that are planned but not built yet.
export function PlaceholderScreen({
  kicker,
  title,
  body,
  icon = 'construct',
}: {
  kicker: string;
  title: string;
  body: string;
  icon?: IconName;
}) {
  return (
    <Screen kicker={kicker} title={title}>
      <EmptyState icon={icon} title="Coming soon" body={body} />
    </Screen>
  );
}
