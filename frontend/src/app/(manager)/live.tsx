import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { FixtureCard } from '@/components/fixture-list';
import { Badge, EmptyState, ErrorText, GradientButton, Reveal, Screen } from '@/components/kit';
import { LineupSetup } from '@/components/lineup-setup';
import { LiveGame } from '@/components/live-game';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { splitFixtures } from '@/features/fixtures';
import { listSavedGames, loadGame } from '@/features/game/storage';
import type { GameState, Player } from '@/features/game/types';
import { positionShort } from '@/features/profile';
import { getLineupOnServer, type Fixture, type LineupPlayer } from '@/lib/api';
import { useFixtures } from '@/lib/use-fixtures';
import { useAvailability } from '@/lib/use-medical';
import { useRoster } from '@/lib/use-roster';

type Stage =
  | { kind: 'pick' }
  | { kind: 'lineup'; fixture: Fixture; saved: LineupPlayer[] }
  | { kind: 'game'; fixture: Fixture; lineup: LineupPlayer[]; saved: GameState | null };

// Live tab: choose the game, confirm the line-up, then record.
export default function LiveScreen() {
  const { user } = useAuth();
  const { fixtures, error: fixtureError } = useFixtures();
  const { roster, error: rosterError } = useRoster();
  const { availability } = useAvailability();
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [savedGames, setSavedGames] = useState<Record<number, number>>({}); // fixture id -> events waiting

  // Games saved on this phone (in progress, or ended but not yet uploaded), shown with a Resume badge.
  useFocusEffect(
    useCallback(() => {
      if (stage.kind !== 'pick') return;
      listSavedGames().then((games) =>
        setSavedGames(Object.fromEntries(games.filter((g) => !g.ended).map((g) => [g.fixtureId, g.outbox.length]))),
      );
    }, [stage.kind]),
  );

  if (!user) return null;

  async function chooseGame(fixture: Fixture) {
    setError('');
    setLoadingId(fixture.id);
    try {
      // A game already in progress on this phone carries on exactly where it was.
      const local = await loadGame(fixture.id);
      if (local && !local.ended) {
        const lineup: LineupPlayer[] = local.roster.map((p) => ({
          rosterPlayerId: Number(p.id),
          name: p.name,
          position: null,
          jersey: p.jersey,
          starter: false,
        }));
        setStage({ kind: 'game', fixture, lineup, saved: local });
        return;
      }
      const saved = await getLineupOnServer(fixture.id, user!.serverId);
      setStage({ kind: 'lineup', fixture, saved });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the line-up.');
    } finally {
      setLoadingId(null);
    }
  }

  // Leaving is safe: the game is saved on the phone and keeps uploading in the background.
  function leaveGame() {
    setStage({ kind: 'pick' });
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
        fixtureId={stage.fixture.id}
        userId={user.serverId}
        saved={stage.saved}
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
        availability={availability ?? []}
        userId={user.serverId}
        onBack={() => setStage({ kind: 'pick' })}
        onStart={(lineup) => setStage({ kind: 'game', fixture: stage.fixture, lineup, saved: null })}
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
              {savedGames[f.id] !== undefined ? (
                <Badge
                  label={savedGames[f.id] > 0 ? `IN PROGRESS · ${savedGames[f.id]} TO UPLOAD` : 'IN PROGRESS · TAP TO RESUME'}
                  tone="error"
                  icon="play"
                />
              ) : null}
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
