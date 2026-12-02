import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import { Avatar, Reveal, Screen, SectionTitle, StatTile } from '@/components/kit';
import { LastGameSpotlight, NoGamesCard } from '@/components/last-game';
import { NextGameHero } from '@/components/next-game-hero';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { greeting, seasonRecord, splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { useFixtures } from '@/lib/use-fixtures';
import { useSeason } from '@/lib/use-season';

export default function PlayerHome() {
  const { user } = useAuth();
  const photos = usePhotos();
  const { summary } = useSeason();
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
      right={<Avatar name={user.name} size={48} ring uri={photos.user(user.serverId)} />}
    >
      <Reveal index={0}>
        {upcoming[0] ? (
          <NextGameHero fixture={upcoming[0]} teamName={user.team.name} />
        ) : (
          <NoGamesCard body="The schedule appears here once the manager adds games." />
        )}
      </Reveal>

      <Reveal index={1}>
        <LastGameSpotlight summary={summary} showMine />
      </Reveal>

      <Reveal index={2} style={styles.row}>
        <StatTile label="TEAM RECORD" value={record.text} tone="accent" />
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
});
