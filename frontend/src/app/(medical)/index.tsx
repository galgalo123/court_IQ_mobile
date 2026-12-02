import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AvailabilityRow, useInjuryEditor } from '@/components/availability-row';
import { Avatar, Card, EmptyState, ErrorText, GradientButton, IconBubble, Reveal, Screen, SectionTitle, StatTile } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { greeting } from '@/features/fixtures';
import { dayFromToday, formatDate, relativeDays } from '@/features/medical';
import { useAvailability, useInjuries } from '@/lib/use-medical';

// The team doctor's overview: who is available, who is injured, and which follow-ups are coming up.
export default function MedicalHome() {
  const { user } = useAuth();
  const photos = usePhotos();
  const { availability, error, reload } = useAvailability();
  const { injuries, error: injuryError, reload: reloadInjuries } = useInjuries();
  const { open, editor } = useInjuryEditor(injuries, () => {
    reload();
    reloadInjuries();
  });
  if (!user) return null;

  const list = availability ?? [];
  const count = (s: string) => list.filter((p) => p.status === s).length;
  const injured = list.filter((p) => p.status !== 'AVAILABLE');
  const today = dayFromToday(0);
  const soon = dayFromToday(7);
  const followUps = (injuries ?? [])
    .filter((i) => i.status !== 'CLEARED' && i.followUpOn && i.followUpOn <= soon)
    .sort((a, b) => (a.followUpOn ?? '').localeCompare(b.followUpOn ?? ''));

  return (
    <Screen
      kicker={`TEAM DOCTOR · ${user.team.name.toUpperCase()}`}
      title={`${greeting()}, Doc`}
      right={<Avatar name={user.name} size={48} ring uri={photos.user(user.serverId)} />}
    >
      <ErrorText>{error || injuryError}</ErrorText>
      {availability === null && !error ? <ActivityIndicator color={palette.accent} /> : null}

      <Reveal index={0} style={styles.row}>
        <StatTile label="AVAILABLE" value={String(count('AVAILABLE'))} tone="success" />
        <StatTile label="RESTRICTED" value={String(count('RESTRICTED'))} tone="warning" />
        <StatTile label="OUT" value={String(count('OUT') + count('RECOVERING'))} tone="error" />
      </Reveal>

      {followUps.length > 0 ? (
        <>
          <Reveal index={1}>
            <SectionTitle title="Follow-ups this week" />
          </Reveal>
          {followUps.map((i, n) => (
            <Reveal key={i.id} index={2 + n}>
              <Card style={styles.follow}>
                <IconBubble icon="calendar" tone={i.followUpOn! < today ? 'error' : 'info'} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{i.playerName}</Text>
                  <Text style={styles.meta}>
                    {i.bodyPart} · {formatDate(i.followUpOn)} ({relativeDays(i.followUpOn)})
                  </Text>
                </View>
              </Card>
            </Reveal>
          ))}
        </>
      ) : null}

      <Reveal index={6}>
        <SectionTitle title={`Injured · ${injured.length}`} action="All players" onAction={() => router.push('/players')} />
      </Reveal>
      {availability && injured.length === 0 ? (
        <EmptyState
          icon="happy"
          title="Everyone is fit"
          body="Record an injury from the Players tab when a player gets hurt."
          action={<GradientButton label="Players" icon="people" size="md" onPress={() => router.push('/players')} />}
        />
      ) : null}
      {injured.map((p, n) => (
        <Reveal key={p.rosterPlayerId} index={7 + n}>
          <AvailabilityRow player={p} onPress={() => open(p)} />
        </Reveal>
      ))}
      {editor}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800' },
  meta: { color: palette.muted, fontSize: 13 },
});
