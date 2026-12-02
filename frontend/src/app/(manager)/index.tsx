import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import {
  Avatar,
  Card,
  Ionicons,
  GradientButton,
  IconBubble,
  PressableScale,
  Reveal,
  Screen,
  SectionTitle,
  StatTile,
  type IconName,
  type Tone,
} from '@/components/kit';
import { LastGameSpotlight, NoGamesCard } from '@/components/last-game';
import { NextGameHero } from '@/components/next-game-hero';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { greeting, seasonRecord, splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { getTeamMembersOnServer } from '@/lib/api';
import { useFixtures } from '@/lib/use-fixtures';
import { useSeason } from '@/lib/use-season';

const ACTIONS: { icon: IconName; label: string; tone: Tone; href: '/games' | '/live' | '/players' | '/season' }[] = [
  { icon: 'add-circle', label: 'Add game', tone: 'accent', href: '/games' },
  { icon: 'radio-button-on', label: 'Go live', tone: 'error', href: '/live' },
  { icon: 'analytics', label: 'Stats', tone: 'violet', href: '/season' },
  { icon: 'people', label: 'Roster', tone: 'info', href: '/players' },
];

export default function ManagerHome() {
  const { user } = useAuth();
  const photos = usePhotos();
  const { fixtures } = useFixtures();
  const { summary } = useSeason();
  const waiting = useWaitingStaff(user?.team.id);
  if (!user) return null;

  const team = user.team;
  const firstName = user.name.split(' ')[0];
  const { upcoming, results } = splitFixtures(fixtures ?? []);
  const next = upcoming[0];
  const record = seasonRecord(fixtures ?? []);

  return (
    <Screen
      kicker={team.name.toUpperCase()}
      title={`${greeting()}, ${firstName}`}
      subtitle={leagueNames(team.leagueIds)}
      right={<Avatar name={user.name} size={48} ring uri={photos.user(user.serverId)} />}
    >
      {waiting.length > 0 ? (
        <Reveal index={0}>
          <Card style={styles.waiting} onPress={() => router.push('/players')}>
            <IconBubble icon="shield-checkmark" tone="warning" size={42} />
            <View style={styles.waitingText}>
              <Text style={styles.waitingTitle}>
                {waiting.length === 1 ? `${waiting[0]} is waiting for approval` : `${waiting.length} staff are waiting for approval`}
              </Text>
              <Text style={styles.waitingBody}>They can’t see the team until you approve them.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={palette.muted} />
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={0}>
        {next ? (
          <NextGameHero
            fixture={next}
            teamName={team.name}
            action={<GradientButton label="Start live stats" icon="radio-button-on" onPress={() => router.push('/live')} />}
          />
        ) : (
          <NoGamesCard body="Add your next fixture for a countdown to tip-off." canAdd />
        )}
      </Reveal>

      <Reveal index={1} style={styles.row}>
        <StatTile label="RECORD" value={record.text} tone="accent" />
        <StatTile label="PLAYED" value={String(record.played)} />
        <StatTile label="AVG PTS" value={record.avgFor === null ? '—' : record.avgFor.toFixed(0)} />
      </Reveal>

      <Reveal index={2}>
        <SectionTitle title="Quick actions" />
      </Reveal>
      <Reveal index={3} style={styles.actions}>
        {ACTIONS.map((a) => (
          <PressableScale key={a.label} onPress={() => router.push(a.href)} style={styles.action}>
            <IconBubble icon={a.icon} tone={a.tone} size={46} />
            <Text style={styles.actionText}>{a.label}</Text>
          </PressableScale>
        ))}
      </Reveal>

      {summary && summary.games.length > 0 ? (
        <Reveal index={4}>
          <LastGameSpotlight summary={summary} />
        </Reveal>
      ) : results[0] ? (
        <>
          <Reveal index={4}>
            <SectionTitle title="Last result" action="All games" onAction={() => router.push('/games')} />
          </Reveal>
          <Reveal index={5}>
            <FixtureCard fixture={results[0]} />
          </Reveal>
        </>
      ) : null}

      {upcoming.length > 1 ? (
        <>
          <Reveal index={6}>
            <SectionTitle title="Coming up" action="Schedule" onAction={() => router.push('/games')} />
          </Reveal>
          {upcoming.slice(1, 3).map((f, i) => (
            <Reveal key={f.id} index={7 + i}>
              <FixtureCard fixture={f} />
            </Reveal>
          ))}
        </>
      ) : null}
      <View style={styles.bottom} />
    </Screen>
  );
}

// Names of coaches and doctors who joined with the team code and still need the manager's approval.
function useWaitingStaff(teamId: string | undefined) {
  const [names, setNames] = useState<string[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!teamId) return;
      getTeamMembersOnServer(teamId)
        .then((list) => setNames(list.filter((m) => !m.approved).map((m) => m.name.split(' ')[0])))
        .catch(() => {});
    }, [teamId]),
  );
  return names;
}

const styles = StyleSheet.create({
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderColor: palette.warning, borderWidth: 1 },
  waitingText: { flex: 1, gap: 2 },
  waitingTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  waitingBody: { color: palette.muted, fontSize: 13 },
  row: { flexDirection: 'row', gap: 10 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', gap: 8, backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, paddingVertical: 14 },
  actionText: { color: palette.text, fontSize: 12, fontWeight: '700' },
  bottom: { height: 8 },
});
