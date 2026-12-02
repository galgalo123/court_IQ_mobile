import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Badge, Card, ErrorText, HeroCard, IconBubble, Ionicons, Reveal, Screen, SectionTitle, type IconName } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { formatDate, relativeDays, STATUS_INFO } from '@/features/medical';
import { getMyHealthOnServer, type AvailabilityStatus, type MyHealth } from '@/lib/api';

const ICON: Record<AvailabilityStatus, IconName> = {
  AVAILABLE: 'checkmark-circle',
  RESTRICTED: 'remove-circle',
  RECOVERING: 'fitness',
  OUT: 'close-circle',
};

// A player's own availability, set by the team doctor, with the recovery note the doctor shared.
export default function PlayerHealth() {
  const { user } = useAuth();
  const [health, setHealth] = useState<MyHealth | null>(null);
  const [error, setError] = useState('');
  const teamId = user?.team.id;
  const userId = user?.serverId;

  useFocusEffect(
    useCallback(() => {
      if (!teamId || !userId) return;
      getMyHealthOnServer(teamId, userId)
        .then((h) => {
          setHealth(h);
          setError('');
        })
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load your status.'));
    }, [teamId, userId]),
  );

  const info = health ? STATUS_INFO[health.status] : null;
  const injured = health && health.status !== 'AVAILABLE';

  return (
    <Screen kicker="HEALTH" title="Your availability">
      <ErrorText>{error}</ErrorText>
      {!health && !error ? <ActivityIndicator color={palette.accent} /> : null}

      {health && info ? (
        <Reveal index={0}>
          <HeroCard colors={injured ? gradients.live : gradients.win}>
            <View style={styles.statusRow}>
              <IconBubble icon={ICON[health.status]} tone={info.tone} size={56} />
              <View style={styles.flex}>
                <Text style={styles.label}>CURRENT STATUS</Text>
                <Text style={styles.big}>{info.label}</Text>
              </View>
            </View>
            <Text style={styles.body}>{info.body}</Text>
            {injured ? (
              <View style={styles.badges}>
                {health.bodyPart ? <Badge label={health.bodyPart.toUpperCase()} tone="info" icon="bandage" /> : null}
                {health.injuredOn ? <Badge label={`SINCE ${formatDate(health.injuredOn).toUpperCase()}`} tone="neutral" /> : null}
              </View>
            ) : null}
          </HeroCard>
        </Reveal>
      ) : null}

      {injured && health?.expectedReturn ? (
        <Reveal index={1}>
          <Card style={styles.row}>
            <IconBubble icon="calendar" tone="success" />
            <View style={styles.flex}>
              <Text style={styles.rowLabel}>Expected back</Text>
              <Text style={styles.rowValue}>
                {formatDate(health.expectedReturn)} · {relativeDays(health.expectedReturn)}
              </Text>
            </View>
          </Card>
        </Reveal>
      ) : null}

      {injured && health?.followUpOn ? (
        <Reveal index={2}>
          <Card style={styles.row}>
            <IconBubble icon="medkit" tone="info" />
            <View style={styles.flex}>
              <Text style={styles.rowLabel}>Next check with the doctor</Text>
              <Text style={styles.rowValue}>
                {formatDate(health.followUpOn)} · {relativeDays(health.followUpOn)}
              </Text>
            </View>
          </Card>
        </Reveal>
      ) : null}

      {health?.playerNote ? (
        <Reveal index={3}>
          <SectionTitle title="From your team doctor" />
          <Card style={styles.note}>
            <Ionicons name="chatbubble-ellipses" size={18} color={palette.accent} />
            <Text style={styles.noteText}>{health.playerNote}</Text>
          </Card>
        </Reveal>
      ) : null}

      {injured ? (
        <Text style={styles.footer}>Only the team doctor can clear you to return to training and games.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  label: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  big: { color: palette.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.5 },
  body: { color: palette.muted, fontSize: 14, lineHeight: 20 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowLabel: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  rowValue: { color: palette.text, fontSize: 16, fontWeight: '800' },
  note: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 10 },
  noteText: { flex: 1, color: palette.text, fontSize: 15, lineHeight: 22 },
  footer: { color: palette.faint, fontSize: 12, textAlign: 'center', marginTop: 6 },
});
