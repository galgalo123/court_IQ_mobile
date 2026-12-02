import { ActivityIndicator } from 'react-native';

import { AvailabilityRow, useInjuryEditor } from '@/components/availability-row';
import { EmptyState, ErrorText, Reveal, Screen } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAvailability, useInjuries } from '@/lib/use-medical';

// Every player with their availability. Tap a player to record an injury or update their recovery.
export default function MedicalPlayers() {
  const { availability, error, reload } = useAvailability();
  const { injuries, reload: reloadInjuries } = useInjuries();
  const { open, editor } = useInjuryEditor(injuries, () => {
    reload();
    reloadInjuries();
  });

  return (
    <Screen kicker="PLAYERS" title="Availability" subtitle="Tap a player to record an injury or update their recovery.">
      <ErrorText>{error}</ErrorText>
      {availability === null && !error ? <ActivityIndicator color={palette.accent} /> : null}
      {availability && availability.length === 0 ? (
        <EmptyState icon="people" title="No players yet" body="Players appear here once the team manager adds them to the roster." />
      ) : null}
      {availability?.map((p, i) => (
        <Reveal key={p.rosterPlayerId} index={i}>
          <AvailabilityRow player={p} onPress={() => open(p)} />
        </Reveal>
      ))}
      {editor}
    </Screen>
  );
}
