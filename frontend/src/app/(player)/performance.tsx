import { StyleSheet, Text, View } from 'react-native';

import { GrowingBars, Meter } from '@/components/bars';
import { Card, EmptyState, HeroCard, Reveal, Screen, SectionTitle, StatTile } from '@/components/kit';
import { SampleBanner } from '@/components/sample-banner';
import { palette } from '@/constants/palette';
import { SAMPLE_LAST_FIVE, SAMPLE_SEASON, SHOW_SAMPLE_DATA } from '@/features/sample';

export default function PlayerPerformance() {
  if (!SHOW_SAMPLE_DATA) {
    return (
      <Screen kicker="STATS" title="Your season">
        <EmptyState icon="stats-chart" title="No games recorded yet" body="Your numbers fill in here automatically after your team records a game live." />
      </Screen>
    );
  }

  return (
    <Screen kicker="STATS" title="Your season">
      <SampleBanner />

      <Reveal index={0}>
        <HeroCard>
          <Text style={styles.heroLabel}>POINTS PER GAME</Text>
          <View style={styles.heroRow}>
            <Text style={styles.heroValue}>{SAMPLE_SEASON.ppg}</Text>
            <View style={styles.trendPill}>
              <Text style={styles.trendText}>▲ {SAMPLE_SEASON.pm}</Text>
            </View>
          </View>
          <View style={styles.row}>
            <Mini label="REB" value={SAMPLE_SEASON.rpg} />
            <Mini label="AST" value={SAMPLE_SEASON.apg} />
            <Mini label="MIN" value={SAMPLE_SEASON.min} />
          </View>
        </HeroCard>
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title="Last five games" />
      </Reveal>
      <Reveal index={2}>
        <Card>
          <GrowingBars values={SAMPLE_LAST_FIVE} labels={SAMPLE_LAST_FIVE.map((_, i) => `G${i + 1}`)} />
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionTitle title="Shooting" />
      </Reveal>
      <Reveal index={4}>
        <Card style={styles.meters}>
          <Meter label="Field goals" value={parseInt(SAMPLE_SEASON.fg, 10)} />
          <Meter label="Three-pointers" value={parseInt(SAMPLE_SEASON.tp, 10)} />
          <Meter label="Free throws" value={parseInt(SAMPLE_SEASON.ft, 10)} />
        </Card>
      </Reveal>

      <Reveal index={5} style={styles.row}>
        <StatTile label="PLUS/MINUS" value={SAMPLE_SEASON.pm} tone="success" />
        <StatTile label="MINUTES" value={SAMPLE_SEASON.min} />
      </Reveal>
    </Screen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  heroLabel: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroValue: { color: palette.text, fontSize: 64, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  trendPill: { backgroundColor: palette.successSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  trendText: { color: palette.success, fontSize: 13, fontWeight: '800' },
  mini: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 16, padding: 12, alignItems: 'center' },
  miniValue: { color: palette.text, fontSize: 22, fontWeight: '900' },
  miniLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  meters: { gap: 18 },
});
