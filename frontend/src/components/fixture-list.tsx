import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/constants/palette';
import { formatWhen, HOME_AWAY_LABEL, matchup, resultLabel, splitFixtures } from '@/features/fixtures';
import { leagueName } from '@/features/league';
import type { Fixture } from '@/lib/api';

export function FixtureCard({ fixture, onPress }: { fixture: Fixture; onPress?: () => void }) {
  const result = resultLabel(fixture);
  const won = result?.startsWith('W');
  const status =
    fixture.status === 'LIVE' ? '● LIVE'
    : fixture.status === 'POSTPONED' ? 'POSTPONED'
    : fixture.status === 'CANCELLED' ? 'CANCELLED'
    : null;

  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.meta}>{formatWhen(fixture.startsAt).toUpperCase()}</Text>
        {status ? <Text style={[styles.status, fixture.status === 'LIVE' && styles.live]}>{status}</Text> : null}
      </View>
      <View style={styles.middle}>
        <Text style={styles.opponent} numberOfLines={1}>
          {matchup(fixture)}
        </Text>
        {result ? <Text style={[styles.result, won ? styles.win : styles.loss]}>{result}</Text> : null}
      </View>
      <Text style={styles.meta}>
        {leagueName(fixture.leagueId)} · {HOME_AWAY_LABEL[fixture.homeAway]}
        {fixture.location ? ` · ${fixture.location}` : ''}
      </Text>
    </Pressable>
  );
}

// Upcoming games, then results. Pass onPress to make the cards tappable (the manager edits them).
export function FixtureList({
  fixtures,
  onPress,
  emptyText,
}: {
  fixtures: Fixture[];
  onPress?: (f: Fixture) => void;
  emptyText: string;
}) {
  const { upcoming, results } = splitFixtures(fixtures);
  if (fixtures.length === 0) return <Text style={styles.empty}>{emptyText}</Text>;

  return (
    <View style={styles.list}>
      <Text style={styles.section}>UPCOMING · {upcoming.length}</Text>
      {upcoming.length === 0 ? <Text style={styles.empty}>No games scheduled.</Text> : null}
      {upcoming.map((f) => (
        <FixtureCard key={f.id} fixture={f} onPress={onPress ? () => onPress(f) : undefined} />
      ))}

      <Text style={[styles.section, styles.gap]}>RESULTS · {results.length}</Text>
      {results.length === 0 ? <Text style={styles.empty}>No results yet.</Text> : null}
      {results.map((f) => (
        <FixtureCard key={f.id} fixture={f} onPress={onPress ? () => onPress(f) : undefined} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  section: { color: palette.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  gap: { marginTop: 12 },
  empty: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 6 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  middle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  opponent: { color: palette.text, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  result: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  win: { color: palette.success },
  loss: { color: palette.error },
  meta: { color: palette.muted, fontSize: 12 },
  status: { color: palette.warning, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  live: { color: palette.error },
});
