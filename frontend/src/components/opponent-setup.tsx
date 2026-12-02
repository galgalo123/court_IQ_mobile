import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { Badge, ErrorText, GhostButton, GradientButton, IconButton, Ionicons, PressableScale, SectionTitle, Screen } from '@/components/kit';
import { palette } from '@/constants/palette';
import { formatWhen } from '@/features/fixtures';
import { saveOpponentLineupOnServer, type Fixture, type OpponentEntry, type OpponentLineup } from '@/lib/api';
import { haptics } from '@/lib/haptics';

const STARTERS = 5;

type Row = { jersey: number; name: string; starter: boolean };

// Before tip-off, after our own line-up: the opponent's players by jersey number (names optional) and
// their starting five. Jerseys from earlier games against the same team are offered with one tap.
export function OpponentSetup({
  fixture,
  userId,
  initial,
  onBack,
  onStart,
}: {
  fixture: Fixture;
  userId: number;
  initial: OpponentLineup;
  onBack: () => void;
  onStart: (players: OpponentEntry[]) => void;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.players.map((p) => ({ jersey: p.jersey, name: p.name ?? '', starter: p.starter })));
  const [jersey, setJersey] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const jerseyRef = useRef<ComponentRef<typeof TextInput>>(null);

  const starters = rows.filter((r) => r.starter).length;
  const taken = new Set(rows.map((r) => r.jersey));
  const suggestions = initial.remembered.filter((k) => !taken.has(k.jersey));

  function sorted(list: Row[]) {
    return [...list].sort((a, b) => a.jersey - b.jersey);
  }

  function add() {
    if (!/^\d{1,2}$/.test(jersey)) {
      haptics.warning();
      return setError('Type their jersey number (0 to 99).');
    }
    const n = Number(jersey);
    if (taken.has(n)) {
      haptics.warning();
      return setError(`#${n} is already on the list.`);
    }
    haptics.success();
    setError('');
    // The first five added start, unless the manager changes it.
    setRows((current) => sorted([...current, { jersey: n, name: name.trim(), starter: starters < STARTERS }]));
    setJersey('');
    setName('');
    jerseyRef.current?.focus();
  }

  function addKnown(k: { jersey: number; name: string | null }) {
    haptics.select();
    setRows((current) => sorted([...current, { jersey: k.jersey, name: k.name ?? '', starter: false }]));
  }

  function addAllKnown() {
    haptics.success();
    setRows((current) => sorted([...current, ...suggestions.map((k) => ({ jersey: k.jersey, name: k.name ?? '', starter: false }))]));
  }

  function toggleStarter(r: Row) {
    if (!r.starter && starters >= STARTERS) {
      haptics.warning();
      return setError('They already have five starters. Tap a star to swap one out.');
    }
    haptics.select();
    setError('');
    setRows((current) => current.map((x) => (x.jersey === r.jersey ? { ...x, starter: !x.starter } : x)));
  }

  function rename(r: Row, value: string) {
    setRows((current) => current.map((x) => (x.jersey === r.jersey ? { ...x, name: value } : x)));
  }

  function remove(r: Row) {
    haptics.press();
    setRows((current) => current.filter((x) => x.jersey !== r.jersey));
  }

  async function save(players: Row[]) {
    setError('');
    setBusy(true);
    try {
      const entries = players.map((r) => ({ jersey: r.jersey, name: r.name.trim() || null, starter: r.starter }));
      const result = await saveOpponentLineupOnServer(fixture.id, userId, entries);
      haptics.success();
      onStart(result.players);
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not save the opponent’s players.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      kicker={`OPPONENT · ${formatWhen(fixture.startsAt).toUpperCase()}`}
      title={fixture.opponent}
      subtitle="Add their jersey numbers so you can record their stats too. Names are optional. Star their starting five."
      right={<IconButton icon="arrow-back" accessibilityLabel="Back to your line-up" onPress={onBack} />}
    >
      <View style={styles.counts}>
        <Badge label={`${rows.length} PLAYERS`} tone="info" icon="shirt" />
        <Badge label={`${starters}/${STARTERS} STARTERS`} tone={starters === STARTERS ? 'success' : 'accent'} icon="star" />
      </View>

      {/* Quick add */}
      <View style={styles.addRow}>
        <View style={styles.jerseyBox}>
          <Text style={styles.hash}>#</Text>
          <TextInput
            ref={jerseyRef}
            value={jersey}
            onChangeText={(v) => setJersey(v.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="23"
            placeholderTextColor={palette.faint}
            selectionColor={palette.accent}
            style={styles.jerseyInput}
            returnKeyType="done"
            onSubmitEditing={add}
            accessibilityLabel="Opponent jersey number"
          />
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Name (optional)"
          placeholderTextColor={palette.faint}
          selectionColor={palette.accent}
          style={styles.nameInput}
          returnKeyType="done"
          onSubmitEditing={add}
          maxLength={60}
          accessibilityLabel="Opponent player name"
        />
        <PressableScale haptic="none" onPress={add} style={styles.addBtn} accessibilityLabel="Add player">
          <Ionicons name="add" size={26} color="#fff" />
        </PressableScale>
      </View>
      <ErrorText>{error}</ErrorText>

      {suggestions.length > 0 ? (
        <>
          <SectionTitle title="Seen in earlier games" action="Add all" onAction={addAllKnown} />
          <View style={styles.chips}>
            {suggestions.map((k) => (
              <PressableScale key={k.jersey} haptic="none" onPress={() => addKnown(k)} style={styles.chip}>
                <Text style={styles.chipJersey}>#{k.jersey}</Text>
                {k.name ? (
                  <Text style={styles.chipName} numberOfLines={1}>
                    {k.name}
                  </Text>
                ) : null}
                <Ionicons name="add-circle" size={16} color={palette.accent} />
              </PressableScale>
            ))}
          </View>
        </>
      ) : null}

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="shirt-outline" size={22} color={palette.muted} />
          <Text style={styles.emptyText}>No opponent players yet. You can also add them during the game.</Text>
        </View>
      ) : null}

      {rows.map((r) => (
        <Animated.View
          key={r.jersey}
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(150)}
          layout={LinearTransition}
          style={[styles.row, r.starter && styles.rowStarter]}
        >
          <View style={styles.bigJersey}>
            <Text style={styles.bigJerseyText}>{r.jersey}</Text>
          </View>
          <TextInput
            value={r.name}
            onChangeText={(v) => rename(r, v)}
            placeholder={`Player #${r.jersey}`}
            placeholderTextColor={palette.faint}
            selectionColor={palette.accent}
            style={styles.rowName}
            maxLength={60}
            accessibilityLabel={`Name for #${r.jersey}`}
          />
          <PressableScale haptic="none" onPress={() => toggleStarter(r)} style={[styles.star, r.starter && styles.starOn]} accessibilityLabel={r.starter ? `#${r.jersey} starts` : `Make #${r.jersey} a starter`}>
            <Ionicons name={r.starter ? 'star' : 'star-outline'} size={20} color={r.starter ? '#fff' : palette.muted} />
          </PressableScale>
          <PressableScale haptic="none" onPress={() => remove(r)} style={styles.remove} accessibilityLabel={`Remove #${r.jersey}`}>
            <Ionicons name="close" size={18} color={palette.muted} />
          </PressableScale>
        </Animated.View>
      ))}

      <GradientButton label={rows.length ? 'Save and go live' : 'Go live'} icon="radio-button-on" onPress={() => save(rows)} loading={busy} />
      {rows.length > 0 ? null : (
        <GhostButton label="Only record their score" icon="calculator-outline" onPress={() => save([])} disabled={busy} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: 'row', gap: 8 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jerseyBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1.5, borderColor: palette.borderStrong, paddingHorizontal: 10, height: 56, width: 84 },
  hash: { color: palette.faint, fontSize: 18, fontWeight: '900' },
  jerseyInput: { flex: 1, color: palette.text, fontSize: 24, fontWeight: '900', textAlign: 'center', padding: 0 },
  nameInput: { flex: 1, height: 56, backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1.5, borderColor: palette.border, paddingHorizontal: 14, color: palette.text, fontSize: 15, fontWeight: '600' },
  addBtn: { width: 56, height: 56, borderRadius: 16, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.surface, borderRadius: 999, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 12, height: 38, maxWidth: '100%' },
  chipJersey: { color: palette.text, fontSize: 15, fontWeight: '900' },
  chipName: { color: palette.muted, fontSize: 13, fontWeight: '600', maxWidth: 120 },
  emptyBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: palette.borderStrong },
  emptyText: { flex: 1, color: palette.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1.5, borderColor: palette.border, padding: 10 },
  rowStarter: { borderColor: palette.info, backgroundColor: palette.infoSoft },
  bigJersey: { width: 48, height: 48, borderRadius: 14, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center' },
  bigJerseyText: { color: palette.text, fontSize: 22, fontWeight: '900' },
  rowName: { flex: 1, color: palette.text, fontSize: 15, fontWeight: '700', paddingVertical: 8 },
  star: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center' },
  starOn: { backgroundColor: palette.info },
  remove: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
});
