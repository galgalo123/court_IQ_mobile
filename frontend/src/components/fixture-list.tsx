import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card, EmptyState, Ionicons, Reveal, Segmented } from '@/components/kit';
import { palette } from '@/constants/palette';
import { formatTime, HOME_AWAY_LABEL, resultLabel, splitFixtures } from '@/features/fixtures';
import { leagueName } from '@/features/league';
import type { Fixture } from '@/lib/api';
import { hasGameView, openGame } from '@/lib/navigation';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function FixtureCard({ fixture, onPress: onPressProp }: { fixture: Fixture; onPress?: () => void }) {
  const onPress = onPressProp ?? (hasGameView(fixture) ? () => openGame(fixture.id) : undefined);
  const d = new Date(fixture.startsAt);
  const result = resultLabel(fixture);
  const outcome = result?.[0];
  const live = fixture.status === 'LIVE';

  return (
    <Card onPress={onPress} style={[styles.card, live && styles.cardLive]} padded={false}>
      <View style={[styles.date, live && styles.dateLive]}>
        <Text style={styles.dateDay}>{DAYS[d.getDay()]}</Text>
        <Text style={styles.dateNum}>{d.getDate()}</Text>
        <Text style={styles.dateMonth}>{MONTHS[d.getMonth()]}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.vs}>{fixture.homeAway === 'AWAY' ? 'AT' : 'VS'}</Text>
          {live ? <Badge label="LIVE" tone="error" dot /> : null}
          {fixture.status === 'POSTPONED' ? <Badge label="POSTPONED" tone="warning" /> : null}
          {fixture.status === 'CANCELLED' ? <Badge label="CANCELLED" tone="neutral" /> : null}
        </View>
        <Text style={styles.opponent} numberOfLines={1}>
          {fixture.opponent}
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={12} color={palette.muted} />
          <Text style={styles.meta}>{formatTime(d)}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {leagueName(fixture.leagueId)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={12} color={palette.muted} />
          <Text style={styles.meta} numberOfLines={1}>
            {fixture.location || HOME_AWAY_LABEL[fixture.homeAway]}
          </Text>
        </View>
      </View>

      {result ? (
        <View style={styles.result}>
          <View style={[styles.outcome, outcome === 'W' ? styles.win : outcome === 'L' ? styles.loss : styles.draw]}>
            <Text style={styles.outcomeText}>{outcome}</Text>
          </View>
          <Text style={styles.score}>{result.slice(2)}</Text>
        </View>
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={18} color={palette.faint} style={styles.chevron} />
      ) : null}
    </Card>
  );
}

// Upcoming games or results, switched with a segmented control. Pass onPress to make cards tappable.
export function FixtureList({
  fixtures,
  onPress,
  emptyText,
}: {
  fixtures: Fixture[];
  onPress?: (f: Fixture) => void;
  emptyText: string;
}) {
  const [tab, setTab] = useState<'upcoming' | 'results'>('upcoming');
  const { upcoming, results } = splitFixtures(fixtures);
  const shown = tab === 'upcoming' ? upcoming : results;

  if (fixtures.length === 0) return <EmptyState icon="calendar" title="No games yet" body={emptyText} />;

  return (
    <View style={styles.list}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: `Upcoming · ${upcoming.length}` },
          { value: 'results', label: `Results · ${results.length}` },
        ]}
      />
      {shown.length === 0 ? (
        <EmptyState
          icon={tab === 'upcoming' ? 'calendar-outline' : 'trophy-outline'}
          title={tab === 'upcoming' ? 'Nothing scheduled' : 'No results yet'}
          body={tab === 'upcoming' ? 'New games show up here.' : 'Finished games and their scores show up here.'}
        />
      ) : null}
      {shown.map((f, i) => (
        <Reveal key={`${tab}-${f.id}`} index={i}>
          <FixtureCard fixture={f} onPress={onPress ? () => onPress(f) : undefined} />
        </Reveal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 14 },
  cardLive: { borderColor: palette.error },
  date: { width: 58, paddingVertical: 10, borderRadius: 16, backgroundColor: palette.raised, alignItems: 'center' },
  dateLive: { backgroundColor: palette.errorSoft },
  dateDay: { color: palette.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  dateNum: { color: palette.text, fontSize: 24, fontWeight: '900', lineHeight: 28 },
  dateMonth: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  body: { flex: 1, gap: 3 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vs: { color: palette.faint, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  opponent: { color: palette.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  meta: { color: palette.muted, fontSize: 12, flexShrink: 1 },
  metaDot: { color: palette.faint, fontSize: 12 },
  result: { alignItems: 'center', gap: 6, paddingRight: 4 },
  outcome: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  win: { backgroundColor: palette.success },
  loss: { backgroundColor: palette.error },
  draw: { backgroundColor: palette.muted },
  outcomeText: { color: palette.inverse, fontSize: 15, fontWeight: '900' },
  score: { color: palette.text, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chevron: { paddingRight: 4 },
});
