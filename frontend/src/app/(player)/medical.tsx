import { StyleSheet, Text, View } from 'react-native';

import { Card, HeroCard, IconBubble, Reveal, Screen, SectionTitle, type IconName, type Tone } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';

const STATUSES: { label: string; body: string; icon: IconName; tone: Tone }[] = [
  { label: 'Available', body: 'Cleared for training and games.', icon: 'checkmark-circle', tone: 'success' },
  { label: 'Restricted', body: 'Can train with limits set by the doctor.', icon: 'remove-circle', tone: 'warning' },
  { label: 'Out', body: 'Injured. The doctor sets how long and clears your return.', icon: 'close-circle', tone: 'error' },
];

export default function PlayerMedical() {
  return (
    <Screen kicker="HEALTH" title="Your availability">
      <Reveal index={0}>
        <HeroCard colors={gradients.night}>
          <IconBubble icon="medkit" tone="info" size={52} />
          <Text style={styles.big}>Not set yet</Text>
          <Text style={styles.body}>
            Your team doctor sets your status after each assessment. Detailed medical notes stay with the doctor.
          </Text>
        </HeroCard>
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title="What each status means" />
      </Reveal>
      {STATUSES.map((s, i) => (
        <Reveal key={s.label} index={2 + i}>
          <Card style={styles.row}>
            <IconBubble icon={s.icon} tone={s.tone} />
            <View style={styles.text}>
              <Text style={styles.label}>{s.label}</Text>
              <Text style={styles.body}>{s.body}</Text>
            </View>
          </Card>
        </Reveal>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: palette.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  body: { color: palette.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
  label: { color: palette.text, fontSize: 16, fontWeight: '800' },
});
