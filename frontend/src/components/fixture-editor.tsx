import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateTimePicker } from '@/components/date-time-picker';
import { Card, ErrorText, GhostButton, GradientButton, IconButton, Segmented } from '@/components/kit';
import { Choice } from '@/components/options';
import { Field } from '@/components/ui';
import { palette } from '@/constants/palette';
import { leagueName } from '@/features/league';
import type { Team } from '@/features/team';
import {
  createFixtureOnServer,
  deleteFixtureOnServer,
  setFixtureResultOnServer,
  updateFixtureOnServer,
  type Fixture,
  type FixtureStatus,
  type HomeAway,
} from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { hasGameView, openGame } from '@/lib/navigation';

const HOME_AWAY: { value: HomeAway; label: string }[] = [
  { value: 'HOME', label: 'Home' },
  { value: 'AWAY', label: 'Away' },
  { value: 'NEUTRAL', label: 'Neutral' },
];

const RESULT_STATUSES: { value: FixtureStatus; label: string }[] = [
  { value: 'SCHEDULED', label: 'Not played' },
  { value: 'FINAL', label: 'Final' },
  { value: 'POSTPONED', label: 'Postponed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

// The next Saturday at 4 PM, as a sensible starting point for a new game.
function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(16, 0, 0, 0);
  return d;
}

type EditorProps = {
  visible: boolean;
  fixture: Fixture | null; // null to add a new game
  team: Team;
  userId: number;
  onClose: () => void;
  onSaved: () => void;
};

// Full-screen sheet to add a game, edit it, record a final score, or delete it. Manager only.
// The form is created fresh each time it opens, so it always starts from the chosen game.
export function FixtureEditor(props: EditorProps) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="pageSheet">
      {props.visible ? <EditorForm {...props} /> : null}
    </Modal>
  );
}

function EditorForm({ fixture, team, userId, onClose, onSaved }: EditorProps) {
  const [opponent, setOpponent] = useState(fixture?.opponent ?? '');
  const [leagueId, setLeagueId] = useState(fixture?.leagueId ?? team.leagueIds[0] ?? '');
  const [homeAway, setHomeAway] = useState<HomeAway>(fixture?.homeAway ?? 'HOME');
  const [location, setLocation] = useState(fixture ? (fixture.location ?? '') : team.homeVenue);
  const [startsAt, setStartsAt] = useState(() => (fixture ? new Date(fixture.startsAt) : defaultStart()));
  const [status, setStatus] = useState<FixtureStatus>(!fixture || fixture.status === 'LIVE' ? 'SCHEDULED' : fixture.status);
  const [teamScore, setTeamScore] = useState(fixture?.teamScore?.toString() ?? '');
  const [opponentScore, setOpponentScore] = useState(fixture?.opponentScore?.toString() ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function chooseHomeAway(value: HomeAway) {
    setHomeAway(value);
    // Fill in the home venue for home games, and clear it when switching away from it.
    if (value === 'HOME' && !location.trim()) setLocation(team.homeVenue);
    if (value !== 'HOME' && location === team.homeVenue) setLocation('');
  }

  async function run(action: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await action();
      haptics.success();
      onSaved();
      onClose();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function fail(message: string) {
    haptics.warning();
    setError(message);
  }

  function save() {
    if (!opponent.trim()) return fail("Enter the opponent's name.");
    if (!leagueId) return fail('Choose the league this game counts for.');
    const input = { opponent: opponent.trim(), leagueId, homeAway, location: location.trim(), startsAt: startsAt.toISOString() };
    run(() => (fixture ? updateFixtureOnServer(fixture.id, userId, input) : createFixtureOnServer(team.id, userId, input)));
  }

  function saveResult() {
    if (!fixture) return;
    if (status === 'FINAL') {
      const ours = Number(teamScore);
      const theirs = Number(opponentScore);
      if (teamScore === '' || opponentScore === '' || !Number.isInteger(ours) || !Number.isInteger(theirs)) {
        return fail('Enter both final scores.');
      }
      return run(() => setFixtureResultOnServer(fixture.id, userId, { status, teamScore: ours, opponentScore: theirs }));
    }
    run(() => setFixtureResultOnServer(fixture.id, userId, { status }));
  }

  function remove() {
    if (!fixture) return;
    if (!confirmDelete) {
      haptics.warning();
      return setConfirmDelete(true);
    }
    run(() => deleteFixtureOnServer(fixture.id, userId));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.grabber} />
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>{fixture ? 'EDIT GAME' : 'NEW GAME'}</Text>
          <Text style={styles.title}>{fixture ? fixture.opponent : 'Add a fixture'}</Text>
        </View>
        <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {fixture && hasGameView(fixture) ? (
            <GhostButton
              label={fixture.status === 'LIVE' ? 'Watch live score' : 'View box score'}
              icon="stats-chart"
              tone="accent"
              onPress={() => {
                onClose();
                openGame(fixture.id);
              }}
            />
          ) : null}
          <Field label="Opponent" icon="shield-half-outline" value={opponent} onChangeText={setOpponent} placeholder="e.g. Ulinzi Warriors" />

          <Text style={styles.label}>League</Text>
          <View style={styles.row}>
            {team.leagueIds.map((id) => (
              <Choice key={id} label={leagueName(id)} icon="trophy-outline" selected={leagueId === id} onPress={() => setLeagueId(id)} />
            ))}
          </View>

          <Text style={styles.label}>Home or away</Text>
          <Segmented options={HOME_AWAY} value={homeAway} onChange={chooseHomeAway} />

          <Field label="Venue" icon="location-outline" value={location} onChangeText={setLocation} placeholder="e.g. Nyayo National Stadium Gymnasium" />

          <Text style={styles.label}>Date and tip-off</Text>
          <DateTimePicker value={startsAt} onChange={setStartsAt} />

          <ErrorText>{error}</ErrorText>
          <GradientButton label={fixture ? 'Save changes' : 'Add game'} icon={fixture ? 'checkmark' : 'add'} onPress={save} loading={busy} />

          {fixture ? (
            <Card style={styles.resultCard}>
              <Text style={styles.cardTitle}>Final score</Text>
              <Text style={styles.muted}>For games you didn’t record live. Games recorded live fill this in themselves.</Text>
              <View style={styles.row}>
                {RESULT_STATUSES.map((o) => (
                  <Choice key={o.value} label={o.label} selected={status === o.value} onPress={() => setStatus(o.value)} />
                ))}
              </View>
              {status === 'FINAL' ? (
                <Animated.View entering={FadeIn} style={styles.scores}>
                  <ScoreBox label={team.name} value={teamScore} onChange={setTeamScore} />
                  <Text style={styles.dash}>–</Text>
                  <ScoreBox label={opponent || 'Opponent'} value={opponentScore} onChange={setOpponentScore} />
                </Animated.View>
              ) : null}
              <GhostButton label="Save result" icon="trophy" tone="accent" onPress={saveResult} disabled={busy} />
            </Card>
          ) : null}

          {fixture ? (
            <GhostButton
              label={confirmDelete ? 'Tap again to delete this game' : 'Delete game'}
              icon="trash-outline"
              tone="error"
              onPress={remove}
              disabled={busy}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ScoreBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.scoreBox}>
      <Text style={styles.scoreLabel} numberOfLines={1}>
        {label.toUpperCase()}
      </Text>
      <Field label="" value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={3} placeholder="0" style={styles.scoreInput} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: palette.background },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: palette.borderStrong, marginTop: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  kicker: { color: palette.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
  title: { color: palette.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  content: { padding: 20, gap: 14, paddingBottom: 60 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  resultCard: { marginTop: 10, gap: 12 },
  cardTitle: { color: palette.text, fontSize: 18, fontWeight: '800' },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19 },
  scores: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  scoreBox: { flex: 1, gap: 4 },
  scoreLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  scoreInput: { fontSize: 28, fontWeight: '900', textAlign: 'center' },
  dash: { color: palette.faint, fontSize: 28, fontWeight: '800', paddingBottom: 12 },
});
