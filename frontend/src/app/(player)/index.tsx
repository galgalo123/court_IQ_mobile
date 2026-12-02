import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import { Avatar, Badge, Card, EmptyState, Reveal, Screen, SectionTitle, StatTile } from '@/components/kit';
import { NextGameHero } from '@/components/next-game-hero';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { greeting, seasonRecord, splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { positionLabel } from '@/features/profile';
import { useFixtures } from '@/lib/use-fixtures';
import { useProfile } from '@/lib/use-profile';

export default function PlayerHome() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const { fixtures } = useFixtures();
  if (!user) return null;

  const { upcoming, results } = splitFixtures(fixtures ?? []);
  const record = seasonRecord(fixtures ?? []);
  const firstName = user.name.split(' ')[0];

  return (
    <Screen
      kicker={user.team.name.toUpperCase()}
      title={`${greeting()}, ${firstName}`}
      subtitle={leagueNames(user.team.leagueIds)}
      right={<Avatar name={user.name} size={48} ring />}
    >
      <Reveal index={0}>
        <Card style={styles.me}>
          <Avatar name={user.name} size={56} />
          <View style={styles.meText}>
            <Text style={styles.meName}>{user.name}</Text>
            <View style={styles.badges}>
              <Badge label={positionLabel(profile?.position).toUpperCase()} tone="accent" />
              {profile?.height ? <Badge label={profile.height} tone="neutral" icon="resize" /> : null}
            </View>
          </View>
        </Card>
      </Reveal>

      <Reveal index={1}>
        {upcoming[0] ? (
          <NextGameHero fixture={upcoming[0]} teamName={user.team.name} />
        ) : (
          <EmptyState icon="calendar" title="No games scheduled" body="Your team’s schedule appears here once the manager adds games." />
        )}
      </Reveal>

      <Reveal index={2} style={styles.row}>
        <StatTile label="TEAM RECORD" value={`${record.wins}-${record.losses}`} tone="accent" />
        <StatTile label="GAMES" value={String(record.played)} />
      </Reveal>

      {results.length > 0 ? (
        <>
          <Reveal index={3}>
            <SectionTitle title="Recent results" action="My stats" onAction={() => router.push('/performance')} />
          </Reveal>
          {results.slice(0, 3).map((f, i) => (
            <Reveal key={f.id} index={4 + i}>
              <FixtureCard fixture={f} />
            </Reveal>
          ))}
        </>
      ) : null}

      {upcoming.length > 1 ? (
        <>
          <SectionTitle title="Coming up" />
          {upcoming.slice(1, 4).map((f, i) => (
            <Reveal key={f.id} index={7 + i}>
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
  me: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  meText: { flex: 1, gap: 8 },
  meName: { color: palette.text, fontSize: 18, fontWeight: '800' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
