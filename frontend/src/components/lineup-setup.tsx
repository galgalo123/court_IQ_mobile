import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Badge, ErrorText, GradientButton, IconButton, Ionicons, PressableScale, Reveal, Screen } from '@/components/kit';
import { palette } from '@/constants/palette';
import { formatWhen } from '@/features/fixtures';
import { cannotPlay, formatDate, STATUS_INFO } from '@/features/medical';
import { positionShort } from '@/features/profile';
import { saveLineupOnServer, type Availability, type Fixture, type LineupPlayer, type RosterPlayer } from '@/lib/api';
import { haptics } from '@/lib/haptics';

type Row = { player: RosterPlayer; dressed: boolean; jersey: string; starter: boolean };

const STARTERS = 5;

// Before tip-off: who is dressed, the jersey each wears in this game, and the starting five.
export function LineupSetup({
  fixture,
  roster,
  saved,
  availability,
  userId,
  onBack,
  onStart,
}: {
  fixture: Fixture;
  roster: RosterPlayer[];
  saved: LineupPlayer[];
  availability: Availability[];
  userId: number;
  onBack: () => void;
  onStart: (lineup: LineupPlayer[]) => void;
}) {
  // Start from the saved line-up if there is one, otherwise everyone dressed in their usual number.
  const statusOf = (id: number) => availability.find((a) => a.rosterPlayerId === id);
  const ruledOut = (id: number) => {
    const a = statusOf(id);
    return !!a && cannotPlay(a.status);
  };
  const [rows, setRows] = useState<Row[]>(() =>
    roster.map((player) => {
      const s = saved.find((l) => l.rosterPlayerId === player.id);
      return {
        player,
        dressed: ruledOut(player.id) ? false : saved.length === 0 ? true : !!s,
        jersey: (s?.jersey ?? player.jersey)?.toString() ?? '',
        starter: !!s?.starter,
      };
    }),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const dressed = rows.filter((r) => r.dressed);
  const starters = dressed.filter((r) => r.starter).length;
  const jerseyCounts = new Map<string, number>();
  for (const r of dressed) if (r.jersey !== '') jerseyCounts.set(r.jersey, (jerseyCounts.get(r.jersey) ?? 0) + 1);

  function update(id: number, change: Partial<Row>) {
    setRows((current) => current.map((r) => (r.player.id === id ? { ...r, ...change } : r)));
  }

  function toggleDressed(r: Row) {
    if (ruledOut(r.player.id)) {
      haptics.warning();
      return setError(`${r.player.name} is injured and hasn’t been cleared by the team doctor.`);
    }
    haptics.select();
    update(r.player.id, { dressed: !r.dressed, starter: r.dressed ? false : r.starter });
  }

  function toggleStarter(r: Row) {
    if (ruledOut(r.player.id)) {
      haptics.warning();
      return setError(`${r.player.name} is injured and hasn’t been cleared by the team doctor.`);
    }
    if (!r.starter && starters >= STARTERS) {
      haptics.warning();
      return setError('You already have five starters. Tap a starter’s star to swap them out.');
    }
    haptics.select();
    setError('');
    update(r.player.id, { starter: !r.starter, dressed: true });
  }

  async function start() {
    if (dressed.length === 0) {
      haptics.warning();
      return setError('Pick at least one player for this game.');
    }
    const missing = dressed.find((r) => r.jersey === '' || !/^\d{1,2}$/.test(r.jersey));
    if (missing) {
      haptics.warning();
      return setError(`Give ${missing.player.name} a jersey number from 0 to 99.`);
    }
    const duplicate = [...jerseyCounts.entries()].find(([, n]) => n > 1);
    if (duplicate) {
      haptics.warning();
      return setError(`Two players are wearing #${duplicate[0]}.`);
    }
    if (starters === 0) {
      haptics.warning();
      return setError('Tap the star next to your starting players.');
    }

    setError('');
    setBusy(true);
    try {
      const lineup = await saveLineupOnServer(
        fixture.id,
        userId,
        dressed.map((r) => ({ rosterPlayerId: r.player.id, jersey: Number(r.jersey), starter: r.starter })),
      );
      haptics.success();
      onStart(lineup);
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not save the line-up.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      kicker={`LINE-UP · ${formatWhen(fixture.startsAt).toUpperCase()}`}
      title={`vs ${fixture.opponent}`}
      subtitle="Tap players to dress them, set their jersey for this game, and star your starting five."
      right={<IconButton icon="arrow-back" accessibilityLabel="Back to games" onPress={onBack} />}
    >
      <View style={styles.counts}>
        <Badge label={`${dressed.length} DRESSED`} tone="info" icon="shirt" />
        <Badge label={`${starters}/${STARTERS} STARTERS`} tone={starters === STARTERS ? 'success' : 'accent'} icon="star" />
      </View>

      {rows.map((r, i) => {
        const clash = r.dressed && r.jersey !== '' && (jerseyCounts.get(r.jersey) ?? 0) > 1;
        return (
          <Reveal key={r.player.id} index={i}>
            <View style={[styles.row, r.dressed && styles.rowOn, r.starter && styles.rowStarter]}>
              <PressableScale haptic="none" onPress={() => toggleDressed(r)} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked: r.dressed }} accessibilityLabel={`Dress ${r.player.name}`}>
                <View style={[styles.box, r.dressed && styles.boxOn]}>
                  {r.dressed ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
                </View>
              </PressableScale>

              <PressableScale haptic="none" onPress={() => toggleDressed(r)} style={styles.who}>
                <Text style={[styles.name, !r.dressed && styles.dim]} numberOfLines={1}>
                  {r.player.name}
                </Text>
                {(() => {
                  const a = statusOf(r.player.id);
                  if (!a || a.status === 'AVAILABLE') {
                    return <Text style={styles.meta}>{positionShort(r.player.position) || 'No position'}</Text>;
                  }
                  const info = STATUS_INFO[a.status];
                  return (
                    <Text style={[styles.meta, { color: cannotPlay(a.status) ? palette.error : palette.warning }]} numberOfLines={1}>
                      {info.label}
                      {a.bodyPart ? ` · ${a.bodyPart}` : ''}
                      {a.expectedReturn ? ` · back ${formatDate(a.expectedReturn)}` : ''}
                    </Text>
                  );
                })()}
              </PressableScale>

              <View style={[styles.jerseyWrap, clash && styles.jerseyClash]}>
                <Text style={styles.hash}>#</Text>
                <TextInput
                  value={r.jersey}
                  onChangeText={(v) => update(r.player.id, { jersey: v.replace(/\D/g, '').slice(0, 2), dressed: true })}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="–"
                  placeholderTextColor={palette.faint}
                  selectionColor={palette.accent}
                  style={styles.jersey}
                  accessibilityLabel={`Jersey number for ${r.player.name}`}
                />
              </View>

              <PressableScale haptic="none" onPress={() => toggleStarter(r)} style={[styles.star, r.starter && styles.starOn]} accessibilityLabel={r.starter ? `${r.player.name} starts` : `Make ${r.player.name} a starter`}>
                <Ionicons name={r.starter ? 'star' : 'star-outline'} size={20} color={r.starter ? '#fff' : palette.muted} />
              </PressableScale>
            </View>
          </Reveal>
        );
      })}

      <ErrorText>{error}</ErrorText>
      {starters > 0 && starters < STARTERS ? (
        <Animated.Text entering={FadeIn} style={styles.note}>
          You have {starters} starter{starters === 1 ? '' : 's'}. You can bring more players on from the bench during the game.
        </Animated.Text>
      ) : null}
      <GradientButton label="Save line-up and go live" icon="radio-button-on" onPress={start} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  counts: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1.5, borderColor: palette.border, padding: 10 },
  rowOn: { borderColor: palette.borderStrong },
  rowStarter: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  check: { padding: 4 },
  box: { width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  who: { flex: 1, gap: 2 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800' },
  dim: { color: palette.faint },
  meta: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  jerseyWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.background, borderRadius: 12, borderWidth: 1.5, borderColor: palette.border, paddingHorizontal: 8, height: 44, width: 68 },
  jerseyClash: { borderColor: palette.error },
  hash: { color: palette.faint, fontSize: 15, fontWeight: '800' },
  jersey: { flex: 1, color: palette.text, fontSize: 18, fontWeight: '900', textAlign: 'center', padding: 0 },
  star: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center' },
  starOn: { backgroundColor: palette.accent },
  note: { color: palette.muted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
