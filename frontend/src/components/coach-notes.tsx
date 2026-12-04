import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, ErrorText, GradientButton, Ionicons, PressableScale } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { addPlayerNoteOnServer, deletePlayerNoteOnServer, getPlayerNotesOnServer, type PlayerNote } from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Private staff notes on a player, for the manager and head coach. Players never see these.
export function CoachNotes({ rosterPlayerId }: { rosterPlayerId: number }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<PlayerNote[] | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getPlayerNotesOnServer(rosterPlayerId)
      .then((list) => {
        setNotes(list);
        setError('');
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load notes.'));
  }, [rosterPlayerId]);
  useEffect(load, [load]);

  async function add() {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      await addPlayerNoteOnServer(rosterPlayerId, draft.trim());
      haptics.success();
      setDraft('');
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the note.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    try {
      await deletePlayerNoteOnServer(id);
      haptics.tap();
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the note.');
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.headRow}>
        <Ionicons name="lock-closed" size={14} color={palette.muted} />
        <Text style={styles.private}>Only the manager and head coach can see these</Text>
      </View>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder="e.g. Work on left-hand finishes before Saturday"
        placeholderTextColor={palette.faint}
        selectionColor={palette.accent}
        multiline
        maxLength={1000}
        style={styles.input}
      />
      <GradientButton label="Add note" icon="add" size="md" onPress={add} loading={busy} disabled={!draft.trim()} />
      <ErrorText>{error}</ErrorText>
      {notes?.map((n) => (
        <View key={n.id} style={styles.note}>
          <View style={styles.flex}>
            <Text style={styles.body}>{n.body}</Text>
            <Text style={styles.meta}>
              {n.authorName} · {new Date(n.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}
            </Text>
          </View>
          {n.authorId === user?.serverId || user?.role === 'Manager' ? (
            <PressableScale haptic="tap" onPress={() => remove(n.id)} accessibilityLabel="Delete note">
              <Ionicons name="trash-outline" size={18} color={palette.faint} />
            </PressableScale>
          ) : null}
        </View>
      ))}
      {notes && notes.length === 0 ? <Text style={styles.meta}>No notes yet.</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  private: { color: palette.muted, fontSize: 12 },
  input: { minHeight: 70, color: palette.text, fontSize: 15, padding: 12, borderRadius: 12, backgroundColor: palette.raised, borderWidth: 1, borderColor: palette.border, textAlignVertical: 'top' },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingTop: 10, borderTopWidth: 1, borderTopColor: palette.border },
  body: { color: palette.text, fontSize: 14, lineHeight: 20 },
  meta: { color: palette.faint, fontSize: 12, marginTop: 2 },
});
