import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useInjuryEditor } from '@/components/availability-row';
import { Badge, Card, EmptyState, ErrorText, Reveal, Screen, SectionTitle } from '@/components/kit';
import { palette } from '@/constants/palette';
import { formatDate, SEVERITIES, STATUS_INFO } from '@/features/medical';
import type { Injury } from '@/lib/api';
import { useAvailability, useInjuries } from '@/lib/use-medical';

// The full injury history. Open injuries can be updated; cleared ones are kept as the record.
export default function MedicalRecords() {
  const { injuries, error, reload } = useInjuries();
  const { availability, reload: reloadAvailability } = useAvailability();
  const { open, editor } = useInjuryEditor(injuries, () => {
    reload();
    reloadAvailability();
  });

  const current = (injuries ?? []).filter((i) => i.status !== 'CLEARED');
  const past = (injuries ?? []).filter((i) => i.status === 'CLEARED');

  function edit(i: Injury) {
    const player = availability?.find((p) => p.rosterPlayerId === i.rosterPlayerId);
    if (player) open(player);
  }

  return (
    <Screen kicker="RECORDS" title="Medical records" subtitle="Only the team doctor can see this page.">
      <ErrorText>{error}</ErrorText>
      {injuries === null && !error ? <ActivityIndicator color={palette.accent} /> : null}
      {injuries && injuries.length === 0 ? (
        <EmptyState icon="document-text" title="No injuries recorded" body="Injuries you record from the Players tab are kept here." />
      ) : null}

      {current.length > 0 ? <SectionTitle title={`Current · ${current.length}`} /> : null}
      {current.map((i, n) => (
        <Reveal key={i.id} index={n}>
          <Record injury={i} onPress={() => edit(i)} />
        </Reveal>
      ))}

      {past.length > 0 ? <SectionTitle title={`Cleared · ${past.length}`} /> : null}
      {past.map((i, n) => (
        <Reveal key={i.id} index={current.length + n}>
          <Record injury={i} />
        </Reveal>
      ))}
      {editor}
    </Screen>
  );
}

function Record({ injury, onPress }: { injury: Injury; onPress?: () => void }) {
  const status = injury.status === 'CLEARED' ? null : STATUS_INFO[injury.status];
  const severity = SEVERITIES.find((s) => s.value === injury.severity);
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={1}>
          {injury.jersey !== null ? `#${injury.jersey} ` : ''}
          {injury.playerName}
        </Text>
        {status ? <Badge label={status.label.toUpperCase()} tone={status.tone} /> : <Badge label="CLEARED" tone="success" icon="checkmark" />}
      </View>
      <View style={styles.badges}>
        <Badge label={injury.bodyPart.toUpperCase()} tone="info" />
        {severity ? <Badge label={severity.label.toUpperCase()} tone={severity.tone} /> : null}
      </View>
      {injury.diagnosis ? <Text style={styles.body}>{injury.diagnosis}</Text> : null}
      <Text style={styles.meta}>
        Injured {formatDate(injury.injuredOn)}
        {injury.status === 'CLEARED'
          ? ` · cleared ${formatDate(injury.clearedOn)}`
          : injury.expectedReturn
            ? ` · expected back ${formatDate(injury.expectedReturn)}`
            : ''}
      </Text>
      {injury.treatment ? <Text style={styles.meta}>Treatment: {injury.treatment}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800', flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  body: { color: palette.text, fontSize: 14, lineHeight: 20 },
  meta: { color: palette.muted, fontSize: 13, lineHeight: 18 },
});
