import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, Text } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import { EmptyState, ErrorText, GradientButton, Reveal, Screen } from '@/components/kit';
import { LineupSetup } from '@/components/lineup-setup';
import { LiveGame } from '@/components/live-game';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { splitFixtures } from '@/features/fixtures';
import type { Player } from '@/features/game/types';
import { positionShort } from '@/features/profile';
import { getLineupOnServer, type Fixture, type LineupPlayer } from '@/lib/api';
import { useFixtures } from '@/lib/use-fixtures';
import { useRoster } from '@/lib/use-roster';

type Stage =
  | { kind: 'pick' }
  | { kind: 'lineup'; fixture: Fixture; saved: LineupPlayer[] }
  | { kind: 'game'; fixture: Fixture; lineup: LineupPlayer[] };

// Live tab: choose the game, confirm the line-up, then record.
export default function LiveScreen() {
  const { user } = useAuth();
  const { fixtures, error: fixtureError } = useFixtures();
  const { roster, error: rosterError } = useRoster();
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  if (!user) return null;

  async function chooseGame(fixture: Fixture) {
    setError('');
    setLoadingId(fixture.id);
    try {
      const saved = await getLineupOnServer(fixture.id, user!.serverId);
      setStage({ kind: 'lineup', fixture, saved });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the line-up.');
    } finally {
      setLoadingId(null);
    }
  }

  function leaveGame() {
    const leave = () => setStage({ kind: 'pick' });
    if (Platform.OS === 'web') return leave();
    Alert.alert('Leave the live game?', 'Stats recorded in this game are not saved to the server yet, so they will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: leave },
    ]);
  }

  if (stage.kind === 'game') {
    const players: Player[] = stage.lineup.map((l) => ({
      id: String(l.rosterPlayerId),
      jersey: l.jersey,
      name: l.name,
      position: positionShort(l.position),
    }));
    const starters = stage.lineup.filter((l) => l.starter).map((l) => String(l.rosterPlayerId));
    return (
      <LiveGame
        key={stage.fixture.id}
        roster={players}
        starters={starters}
        opponent={stage.fixture.opponent}
        teamName={user.team.name}
        onExit={leaveGame}
      />
    );
  }

  if (stage.kind === 'lineup' && roster) {
    return (
      <LineupSetup
        fixture={stage.fixture}
        roster={roster}
        saved={stage.saved}
        userId={user.serverId}
        onBack={() => setStage({ kind: 'pick' })}
        onStart={(lineup) => setStage({ kind: 'game', fixture: stage.fixture, lineup })}
      />
    );
  }

  const { upcoming } = splitFixtures(fixtures ?? []);
  const loading = fixtures === null || roster === null;

  return (
    <Screen kicker="LIVE" title="Go live" subtitle="Choose the game you’re recording.">
      <ErrorText>{error || fixtureError || rosterError}</ErrorText>
      {loading && !fixtureError && !rosterError ? <ActivityIndicator color={palette.accent} /> : null}

      {!loading && roster.length === 0 ? (
        <EmptyState
          icon="people"
          title="Add your players first"
          body="Live stats are recorded for players on your roster. Add them on the Team tab."
          action={<GradientButton label="Go to Team" icon="people" size="md" onPress={() => router.push('/players')} />}
        />
      ) : null}

      {!loading && roster.length > 0 && upcoming.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="No games to record"
          body="Add the game on the Fixtures tab, then come back here to record it."
          action={<GradientButton label="Add a game" icon="add" size="md" onPress={() => router.push('/games')} />}
        />
      ) : null}

      {!loading && roster.length > 0
        ? upcoming.map((f, i) => (
            <Reveal key={f.id} index={i}>
              <FixtureCard fixture={f} onPress={() => chooseGame(f)} />
              {loadingId === f.id ? <ActivityIndicator color={palette.accent} style={styles.spinner} /> : null}
            </Reveal>
          ))
        : null}

      {!loading && roster.length > 0 && upcoming.length > 0 ? (
        <Text style={styles.hint}>{roster.length} players on your roster. You’ll pick who’s dressed next.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  spinner: { marginTop: 8 },
  hint: { color: palette.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },
});
