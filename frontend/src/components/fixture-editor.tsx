import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateTimePicker } from '@/components/date-time-picker';
import { Choice } from '@/components/options';
import { Field, PrimaryButton } from '@/components/ui';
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

// Full-screen form to add a game, edit it, record a final score, or delete it. Manager only.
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
  const [status, setStatus] = useState<FixtureStatus>(
    !fixture || fixture.status === 'LIVE' ? 'SCHEDULED' : fixture.status,
  );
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
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!opponent.trim()) return setError("Enter the opponent's name.");
    if (!leagueId) return setError('Choose the league this game counts for.');
    const input = { opponent: opponent.trim(), leagueId, homeAway, location: location.trim(), startsAt: startsAt.toISOString() };
    run(() => (fixture ? updateFixtureOnServer(fixture.id, userId, input) : createFixtureOnServer(team.id, userId, input)));
  }

  function saveResult() {
    if (!fixture) return;
    if (status === 'FINAL') {
      const ours = Number(teamScore);
      const theirs = Number(opponentScore);
      if (teamScore === '' || opponentScore === '' || !Number.isInteger(ours) || !Number.isInteger(theirs)) {
        return setError('Enter both final scores.');
      }
      return run(() => setFixtureResultOnServer(fixture.id, userId, { status, teamScore: ours, opponentScore: theirs }));
    }
    run(() => setFixtureResultOnServer(fixture.id, userId, { status }));
  }

  function remove() {
    if (!fixture) return;
    if (!confirmDelete) return setConfirmDelete(true);
    run(() => deleteFixtureOnServer(fixture.id, userId));
  }

  return (
    <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>{fixture ? 'Edit game' : 'Add game'}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Field label="Opponent *" value={opponent} onChangeText={setOpponent} placeholder="e.g. Ulinzi Warriors" />

          <Text style={styles.label}>League</Text>
          <View style={styles.row}>
            {team.leagueIds.map((id) => (
              <Choice key={id} label={leagueName(id)} selected={leagueId === id} onPress={() => setLeagueId(id)} />
            ))}
          </View>

          <Text style={styles.label}>Home or away</Text>
          <View style={styles.row}>
            {HOME_AWAY.map((o) => (
              <Choice key={o.value} label={o.label} selected={homeAway === o.value} onPress={() => chooseHomeAway(o.value)} />
            ))}
          </View>

          <Field label="Venue" value={location} onChangeText={setLocation} placeholder="e.g. Nyayo National Stadium Gymnasium" />

          <Text style={styles.label}>Date and time</Text>
          <DateTimePicker value={startsAt} onChange={setStartsAt} />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton label={busy ? 'Saving...' : fixture ? 'Save changes' : 'Add game'} onPress={save} disabled={busy} />

          {fixture ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Result</Text>
              <Text style={styles.muted}>
                For games you didn’t record live. Games recorded live fill this in themselves.
              </Text>
              <View style={styles.row}>
                {RESULT_STATUSES.map((o) => (
                  <Choice key={o.value} label={o.label} selected={status === o.value} onPress={() => setStatus(o.value)} />
                ))}
              </View>
              {status === 'FINAL' ? (
                <View style={styles.row}>
                  <View style={styles.half}>
                    <Field label={team.name} value={teamScore} onChangeText={setTeamScore} keyboardType="number-pad" maxLength={3} />
                  </View>
                  <View style={styles.half}>
                    <Field label={opponent || 'Opponent'} value={opponentScore} onChangeText={setOpponentScore} keyboardType="number-pad" maxLength={3} />
                  </View>
                </View>
              ) : null}
              <PrimaryButton label="Save result" onPress={saveResult} disabled={busy} />
            </View>
          ) : null}

          {fixture ? (
            <Pressable onPress={remove} disabled={busy} style={styles.delete}>
              <Text style={styles.deleteText}>{confirmDelete ? 'Tap again to delete this game' : 'Delete game'}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, borderBottomColor: palette.border, borderBottomWidth: 1 },
  title: { color: palette.text, fontSize: 20, fontWeight: '700' },
  close: { color: palette.muted, fontSize: 16, fontWeight: '600' },
  content: { padding: 24, gap: 14, paddingBottom: 48 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flex: 1, minWidth: 120 },
  error: { color: palette.error, fontSize: 14 },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12, marginTop: 10 },
  cardTitle: { color: palette.text, fontSize: 17, fontWeight: '700' },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19 },
  delete: { height: 52, borderRadius: 12, borderColor: palette.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: palette.error, fontSize: 15, fontWeight: '600' },
});
