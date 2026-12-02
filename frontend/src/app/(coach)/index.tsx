import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import { Avatar, EmptyState, Reveal, Screen, SectionTitle, StatTile } from '@/components/kit';
import { NextGameHero } from '@/components/next-game-hero';
import { useAuth } from '@/contexts/auth-context';
import { greeting, seasonRecord, splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { useFixtures } from '@/lib/use-fixtures';

export default function CoachHome() {
  const { user } = useAuth();
  const { fixtures } = useFixtures();
  if (!user) return null;

  const { upcoming, results } = splitFixtures(fixtures ?? []);
  const record = seasonRecord(fixtures ?? []);

  return (
    <Screen
      kicker={`HEAD COACH · ${user.team.name.toUpperCase()}`}
      title={`${greeting()}, Coach`}
      subtitle={leagueNames(user.team.leagueIds)}
      right={<Avatar name={user.name} size={48} ring />}
    >
      <Reveal index={0}>
        {upcoming[0] ? (
          <NextGameHero fixture={upcoming[0]} teamName={user.team.name} />
        ) : (
          <EmptyState icon="calendar" title="No games scheduled" body="Fixtures appear here once the team manager adds them." />
        )}
      </Reveal>

      <Reveal index={1} style={styles.row}>
        <StatTile label="RECORD" value={`${record.wins}-${record.losses}`} tone="accent" />
        <StatTile label="PLAYED" value={String(record.played)} />
        <StatTile label="AVG PTS" value={record.avgFor === null ? '—' : record.avgFor.toFixed(0)} />
      </Reveal>

      {results.length > 0 ? (
        <>
          <Reveal index={2}>
            <SectionTitle title="Recent results" action="All games" onAction={() => router.push('/games')} />
          </Reveal>
          {results.slice(0, 3).map((f, i) => (
            <Reveal key={f.id} index={3 + i}>
              <FixtureCard fixture={f} />
            </Reveal>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
});
