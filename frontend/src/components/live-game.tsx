import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, SlideInDown, SlideOutDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons, PressableScale, PulseDot, type IconName } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { FOUL_NAME, foulRecord, foulWarning, inPenalty, isFoul, teamFoulCount, type FoulRecord } from '@/features/game/fouls';
import { playerLine, teamPoints } from '@/features/game/stats';
import type { SyncStatus } from '@/features/game/sync';
import { OPP_UNKNOWN, oppId, teamOf, type GameState, type Player, type StatKind, type Team } from '@/features/game/types';
import { useGame } from '@/features/game/useGame';
import { haptics } from '@/lib/haptics';

type Action = { kind: StatKind; label: string; icon?: IconName };

// Scoring actions in made/missed pairs, so the made button always sits on the left.
const SHOTS: [Action, Action][] = [
  [{ kind: 'FG2_MADE', label: '2PT' }, { kind: 'FG2_MISS', label: '2PT' }],
  [{ kind: 'FG3_MADE', label: '3PT' }, { kind: 'FG3_MISS', label: '3PT' }],
  [{ kind: 'FT_MADE', label: 'FT' }, { kind: 'FT_MISS', label: 'FT' }],
];

const OTHER: Action[] = [
  { kind: 'OREB', label: 'OFF REB', icon: 'arrow-up-circle' },
  { kind: 'DREB', label: 'DEF REB', icon: 'arrow-down-circle' },
  { kind: 'STL', label: 'STEAL', icon: 'hand-left' },
  { kind: 'BLK', label: 'BLOCK', icon: 'hand-right' },
  { kind: 'TO', label: 'TURNOVER', icon: 'swap-horizontal' },
  { kind: 'FOUL', label: 'FOUL', icon: 'flag' },
];

// Rarer fouls, one tap each like a personal foul. FIBA counts them all towards a player's 5 fouls, and two
// technical/unsportsmanlike fouls, or one disqualifying foul, get the player ejected.
const SPECIAL_FOULS: Action[] = [
  { kind: 'FOUL_T', label: 'TECH' },
  { kind: 'FOUL_U', label: 'UNSPORT.' },
  { kind: 'FOUL_D', label: 'DISQ.' },
];

const EVENT_TEXT: Record<StatKind, string> = {
  FG2_MADE: '2PT made',
  FG2_MISS: '2PT missed',
  FG3_MADE: '3PT made',
  FG3_MISS: '3PT missed',
  FT_MADE: 'Free throw made',
  FT_MISS: 'Free throw missed',
  OREB: 'Offensive rebound',
  DREB: 'Defensive rebound',
  STL: 'Steal',
  BLK: 'Block',
  TO: 'Turnover',
  FOUL: FOUL_NAME.FOUL,
  FOUL_T: FOUL_NAME.FOUL_T,
  FOUL_U: FOUL_NAME.FOUL_U,
  FOUL_D: FOUL_NAME.FOUL_D,
};

const MADE: StatKind[] = ['FG2_MADE', 'FG3_MADE', 'FT_MADE'];

// Stands in for an opponent the manager didn't see clearly; their stats count for the team only.
const UNKNOWN_PLAYER: Player = { id: OPP_UNKNOWN, jersey: -1, name: 'Unknown', position: '' };

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function shortName(name: string) {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${first[0]}. ${rest.join(' ')}` : first;
}

// "Smoke Tigers" -> "ST", "Northside" -> "NOR".
function abbreviation(name: string) {
  const words = name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean);
  if (words.length === 0) return 'HOME';
  const short = words.length === 1 ? words[0].slice(0, 3) : words.map((w) => w[0]).join('').slice(0, 3);
  return short.toUpperCase();
}

// The live game: scoreboard, players on court, stat pad, bench and play-by-play.
const SYNC_LABEL: Record<SyncStatus, { text: string; icon: IconName; color: string }> = {
  synced: { text: 'Synced', icon: 'cloud-done', color: palette.success },
  syncing: { text: 'Syncing', icon: 'cloud-upload', color: palette.info },
  waiting: { text: 'Waiting', icon: 'cloud-upload-outline', color: palette.warning },
  offline: { text: 'Offline · saved on phone', icon: 'cloud-offline', color: palette.warning },
};

// Shows whether everything recorded has reached the server.
function SyncBadge({ status, pending }: { status: SyncStatus; pending: number }) {
  const s = SYNC_LABEL[status];
  return (
    <View style={[styles.sync, { borderColor: s.color }]} accessibilityLabel={`Sync status: ${s.text}`}>
      <Ionicons name={s.icon} size={13} color={s.color} />
      <Text style={[styles.syncText, { color: s.color }]}>
        {s.text}
        {pending > 0 ? ` · ${pending}` : ''}
      </Text>
    </View>
  );
}

function confirm(title: string, message: string, action: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}

${message}`) ?? true) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

// The live game: scoreboard, both teams on court, stat pad, benches and play-by-play. Everything is saved
// on the phone as it happens and uploaded whenever there is a connection.
export function LiveGame({
  fixtureId,
  userId,
  saved,
  roster,
  starters,
  oppRoster,
  oppStarters,
  opponent,
  teamName,
  onExit,
}: {
  fixtureId: number;
  userId: number;
  saved: GameState | null;
  roster: Player[];
  starters: string[];
  oppRoster: Player[];
  oppStarters: string[];
  opponent: string;
  teamName: string;
  onExit: () => void;
}) {
  const { state, actions, sync } = useGame({ fixtureId, roster, starters, oppRoster, oppStarters, saved, userId });
  const opponentName = opponent;
  const [adding, setAdding] = useState(false);
  // A foul warning ("4 fouls", "fouled out", "ejected") shown for a few seconds after the foul.
  const [warning, setWarning] = useState<{ text: string; severe: boolean; at: number } | null>(null);
  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), warning.severe ? 7000 : 4500);
    return () => clearTimeout(t);
  }, [warning]);

  function endGame() {
    confirm(
      'End the game?',
      `Final score ${teamPoints(state.events, 'us')}–${teamPoints(state.events, 'opp')}. You can't record more after ending.`,
      'End game',
      () => {
        haptics.success();
        actions.endGame();
      },
    );
  }

  const onCourt = state.roster.filter((p) => state.onCourt.includes(p.id));
  const bench = state.roster.filter((p) => !state.onCourt.includes(p.id));
  const oppOnCourt = state.oppRoster.filter((p) => state.oppOnCourt.includes(p.id));
  const oppBench = state.oppRoster.filter((p) => !state.oppOnCourt.includes(p.id));
  const tracksOpp = state.oppRoster.length > 0;

  const everyone = useMemo(
    () => new Map([...state.roster, ...state.oppRoster, UNKNOWN_PLAYER].map((p) => [p.id, p] as const)),
    [state.roster, state.oppRoster],
  );
  const selected = state.selectedPlayerId ? (everyone.get(state.selectedPlayerId) ?? null) : null;
  const selectedTeam: Team | null = selected ? teamOf(selected.id) : null;
  const selectedOnCourt =
    selected !== null &&
    (selected.id === OPP_UNKNOWN || (selectedTeam === 'us' ? state.onCourt : state.oppOnCourt).includes(selected.id));

  const pendingShot = state.pendingAssistEventId !== null ? state.events.find((e) => e.id === state.pendingAssistEventId) : undefined;
  const assistOptions = pendingShot
    ? (pendingShot.team === 'us' ? onCourt : oppOnCourt).filter((p) => p.id !== pendingShot.playerId)
    : [];

  const ourPoints = teamPoints(state.events, 'us');
  const theirPoints = teamPoints(state.events, 'opp');
  const recent = [...state.events].reverse().slice(0, 8);

  const foulsOf = (playerId: string): FoulRecord =>
    foulRecord(state.events.filter((e) => e.playerId === playerId).map((e) => e.kind));
  const ourTeamFouls = teamFoulCount(state.events.filter((e) => e.team === 'us'), state.period);
  const theirTeamFouls = teamFoulCount(state.events.filter((e) => e.team === 'opp'), state.period);

  function record(kind: StatKind, team: Team) {
    let foulAlert: { text: string; severe: boolean } | null = null;
    if (isFoul(kind) && selected && selected.id !== OPP_UNKNOWN) {
      const before = foulsOf(selected.id);
      const after = foulRecord([...state.events.filter((e) => e.playerId === selected.id).map((e) => e.kind), kind]);
      const who = team === 'opp' ? `${abbreviation(opponentName)} #${selected.jersey}` : `#${selected.jersey} ${shortName(selected.name)}`;
      foulAlert = foulWarning(who, before, after);
    }
    if (foulAlert) {
      if (foulAlert.severe) haptics.error();
      else haptics.warning();
      setWarning({ ...foulAlert, at: state.nextEventId }); // a fresh key per warning, so it animates in again
    } else if (MADE.includes(kind)) haptics.success();
    else haptics.press();
    actions.record(kind, team);
  }

  function handleBench(p: Player) {
    const team = teamOf(p.id);
    const court = team === 'us' ? state.onCourt : state.oppOnCourt;
    const outgoing = selected && selectedTeam === team && court.includes(selected.id) ? selected : null;
    if (outgoing) {
      haptics.heavy();
      actions.sub(p.id, outgoing.id);
    } else if (court.length < 5) {
      haptics.heavy();
      actions.sub(p.id, null);
    } else {
      haptics.warning();
    }
  }

  function benchHint(team: Team) {
    const court = team === 'us' ? state.onCourt : state.oppOnCourt;
    if (selected && selectedTeam === team && court.includes(selected.id)) return `Tap who comes in for #${selected.jersey}`;
    if (court.length < 5) return 'Tap a player to bring them on';
    return 'Select a player on court, then tap who comes in';
  }

  function addOpponent(jersey: number, name: string) {
    actions.addOpponent(jersey, name);
    // A new player goes straight on court while the opponent has fewer than five out there.
    if (state.oppOnCourt.length < 5 && !state.oppOnCourt.includes(oppId(jersey))) actions.sub(oppId(jersey), null);
  }

  const nameOf = (id: string | null, team: Team) => {
    if (id === null) return team === 'us' ? teamName : opponentName;
    const p = everyone.get(id);
    if (!p) return team === 'us' ? teamName : opponentName;
    if (team === 'opp') return p.name ? `${abbreviation(opponentName)} #${p.jersey} ${shortName(p.name)}` : `${abbreviation(opponentName)} #${p.jersey}`;
    return `#${p.jersey} ${shortName(p.name)}`;
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.court} style={styles.glow} pointerEvents="none" />
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Scoreboard */}
          <Animated.View entering={FadeInDown.duration(400)}>
            <LinearGradient colors={['#1F1410', '#13151D']} style={styles.board}>
              <View style={styles.boardTop}>
                <View style={styles.liveTag}>
                  {state.running ? <PulseDot /> : <Ionicons name="pause" size={10} color={palette.muted} />}
                  <Text style={[styles.liveText, !state.running && styles.pausedText]}>{state.running ? 'LIVE' : 'PAUSED'}</Text>
                </View>
                <SyncBadge status={sync.status} pending={sync.pending} />
                <PressableScale haptic="tap" onPress={onExit} style={styles.exit} accessibilityLabel="Leave live game; it stays saved">
                  <Ionicons name="chevron-back" size={16} color={palette.muted} />
                  <Text style={styles.exitText}>Games</Text>
                </PressableScale>
              </View>

              <View style={styles.scoreRow}>
                <View style={styles.teamCol}>
                  <Text style={styles.teamAbbr}>{abbreviation(teamName)}</Text>
                  <Animated.Text key={`us-${ourPoints}`} entering={ZoomIn.springify().damping(10)} style={styles.score}>
                    {ourPoints}
                  </Animated.Text>
                  <TeamFouls count={ourTeamFouls} />
                </View>

                <View style={styles.clockCol}>
                  <Text style={styles.period}>Q{state.period}</Text>
                  <Text style={[styles.clock, state.clockSeconds <= 60 && styles.clockLow]}>{formatClock(state.clockSeconds)}</Text>
                </View>

                <View style={[styles.teamCol, styles.right]}>
                  <Text style={[styles.teamAbbr, styles.teamAbbrOpp]}>{abbreviation(opponentName)}</Text>
                  <Animated.Text key={`opp-${theirPoints}`} entering={ZoomIn.springify().damping(10)} style={[styles.score, styles.scoreOpp]}>
                    {theirPoints}
                  </Animated.Text>
                  <TeamFouls count={theirTeamFouls} right />
                </View>
              </View>

              <View style={styles.controls}>
                <View style={styles.periods}>
                  {[1, 2, 3, 4, 5].map((p) => (
                    <PressableScale
                      key={p}
                      haptic="select"
                      disabled={state.running}
                      onPress={() => actions.setPeriod(p)}
                      style={[styles.periodBtn, state.period === p && styles.periodOn]}
                    >
                      <Text style={[styles.periodText, state.period === p && styles.periodTextOn]}>{p === 5 ? 'OT' : `Q${p}`}</Text>
                    </PressableScale>
                  ))}
                </View>
                <PressableScale haptic="heavy" onPress={actions.toggleClock} style={styles.playWrap}>
                  <LinearGradient
                    colors={state.running ? ['#3A3F52', '#272B38'] : gradients.brand}
                    style={styles.play}
                  >
                    <Ionicons name={state.running ? 'pause' : 'play'} size={26} color="#fff" />
                  </LinearGradient>
                </PressableScale>
              </View>
            </LinearGradient>
          </Animated.View>

          {warning ? (
            <Animated.View key={warning.at} entering={FadeInDown.springify().damping(15)} exiting={FadeOut} style={[styles.warn, warning.severe && styles.warnSevere]}>
              <Ionicons name={warning.severe ? 'alert-circle' : 'warning'} size={20} color={warning.severe ? palette.error : palette.warning} />
              <Text style={styles.warnText}>{warning.text}</Text>
              <PressableScale haptic="tap" onPress={() => setWarning(null)} accessibilityLabel="Dismiss">
                <Ionicons name="close" size={18} color={palette.muted} />
              </PressableScale>
            </Animated.View>
          ) : null}

          {/* Opponent: quick score buttons until their players are being tracked */}
          {!tracksOpp ? (
            <>
              <View style={styles.oppRow}>
                <Text style={styles.oppLabel} numberOfLines={1}>
                  {opponentName.toUpperCase()}
                </Text>
                {(
                  [
                    ['FT_MADE', '+1'],
                    ['FG2_MADE', '+2'],
                    ['FG3_MADE', '+3'],
                  ] as const
                ).map(([kind, label]) => (
                  <PressableScale key={kind} haptic="none" onPress={() => record(kind, 'opp')} style={styles.oppBtn}>
                    <Text style={styles.oppText}>{label}</Text>
                  </PressableScale>
                ))}
              </View>
              <PressableScale haptic="tap" onPress={() => setAdding(true)} style={styles.trackOpp}>
                <Ionicons name="shirt-outline" size={15} color={palette.info} />
                <Text style={styles.trackOppText}>Track {opponentName}’s players by jersey</Text>
              </PressableScale>
            </>
          ) : null}

          {/* Our team on court */}
          <View style={styles.sectionRow}>
            <Text style={styles.section}>{abbreviation(teamName)} · ON COURT</Text>
            <Text style={styles.sectionHint}>{onCourt.length}/5 · tap to select</Text>
          </View>
          <Animated.View layout={LinearTransition.springify()} style={styles.court}>
            {onCourt.map((p) => {
              const active = p.id === state.selectedPlayerId;
              const line = playerLine(state.events, p.id, state.minutesSeconds);
              const out = foulsOf(p.id).out;
              return (
                <PressableScale key={p.id} haptic="select" onPress={() => actions.selectPlayer(p.id)} style={styles.tileWrap}>
                  {active ? (
                    <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
                      <PlayerTileBody player={p} points={line.points} fouls={line.fouls} minutes={line.minutesSeconds} out={out} active />
                    </LinearGradient>
                  ) : (
                    <View style={[styles.tile, styles.tileIdle, line.fouls >= 4 && styles.tileFoul, out && styles.tileOut]}>
                      <PlayerTileBody player={p} points={line.points} fouls={line.fouls} minutes={line.minutesSeconds} out={out} />
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </Animated.View>

          {/* Opponent on court: compact jersey chips, plus "?" for a player you didn't see */}
          {tracksOpp ? (
            <>
              <View style={styles.sectionRow}>
                <Text style={[styles.section, styles.sectionOpp]}>{abbreviation(opponentName)} · ON COURT</Text>
                <Text style={styles.sectionHint}>{oppOnCourt.length}/5</Text>
              </View>
              <Animated.View layout={LinearTransition.springify()} style={styles.oppCourt}>
                {oppOnCourt.map((p) => {
                  const line = playerLine(state.events, p.id, state.minutesSeconds);
                  const active = p.id === state.selectedPlayerId;
                  const out = foulsOf(p.id).out;
                  return (
                    <PressableScale
                      key={p.id}
                      haptic="select"
                      onPress={() => actions.selectPlayer(p.id)}
                      style={[styles.oppChip, active && styles.oppChipOn, line.fouls >= 4 && !active && styles.tileFoul, out && !active && styles.tileOut]}
                      accessibilityLabel={`Opponent number ${p.jersey}`}
                    >
                      <Text style={[styles.oppChipJersey, active && styles.onText]}>{p.jersey}</Text>
                      <Text style={[styles.oppChipPts, active && styles.onText, out && !active && styles.outText]}>
                        {out ? (out === 'EJECTED' ? 'EJECTED' : 'OUT') : `${line.points} pts`}
                      </Text>
                      <FoulDots fouls={line.fouls} active={active} />
                    </PressableScale>
                  );
                })}
                <PressableScale
                  haptic="select"
                  onPress={() => actions.selectPlayer(OPP_UNKNOWN)}
                  style={[styles.oppChip, styles.oppChipUnknown, state.selectedPlayerId === OPP_UNKNOWN && styles.oppChipOn]}
                  accessibilityLabel="Opponent player you didn't see"
                >
                  <Text style={[styles.oppChipJersey, state.selectedPlayerId === OPP_UNKNOWN && styles.onText]}>?</Text>
                  <Text style={[styles.oppChipPts, state.selectedPlayerId === OPP_UNKNOWN && styles.onText]}>unsure</Text>
                </PressableScale>
              </Animated.View>
            </>
          ) : null}

          {/* Stat pad, for whichever player is selected */}
          {selected && selectedOnCourt && selectedTeam ? (
            <Animated.View
              key={selectedTeam}
              entering={FadeInDown.springify().damping(16)}
              style={[styles.pad, selectedTeam === 'opp' && styles.padOpp]}
            >
              <View style={styles.padHead}>
                <View style={styles.padTitleRow}>
                  <View style={[styles.teamPill, selectedTeam === 'opp' ? styles.teamPillOpp : styles.teamPillUs]}>
                    <Text style={[styles.teamPillText, { color: selectedTeam === 'opp' ? palette.info : palette.accent }]}>
                      {abbreviation(selectedTeam === 'opp' ? opponentName : teamName)}
                    </Text>
                  </View>
                  <Text style={styles.padTitle} numberOfLines={1}>
                    {selected.id === OPP_UNKNOWN ? 'Player you didn’t see' : `#${selected.jersey} ${selected.name}`}
                  </Text>
                </View>
                {selected.id !== OPP_UNKNOWN ? <PadLine events={state.events} playerId={selected.id} minutes={state.minutesSeconds} /> : null}
              </View>
              {SHOTS.map(([made, miss]) => (
                <View key={made.kind} style={styles.shotRow}>
                  <PressableScale haptic="none" onPress={() => record(made.kind, selectedTeam)} style={[styles.shot, styles.made]} scaleTo={0.94}>
                    <Ionicons name="checkmark-circle" size={22} color={palette.success} />
                    <Text style={[styles.shotText, { color: palette.success }]}>{made.label}</Text>
                  </PressableScale>
                  <PressableScale haptic="none" onPress={() => record(miss.kind, selectedTeam)} style={[styles.shot, styles.miss]} scaleTo={0.94}>
                    <Ionicons name="close-circle" size={22} color={palette.error} />
                    <Text style={[styles.shotText, { color: palette.error }]}>{miss.label}</Text>
                  </PressableScale>
                </View>
              ))}
              <View style={styles.otherGrid}>
                {OTHER.map((a) => (
                  <PressableScale key={a.kind} haptic="none" onPress={() => record(a.kind, selectedTeam)} style={styles.other} scaleTo={0.94}>
                    {a.icon ? <Ionicons name={a.icon} size={18} color={palette.text} /> : null}
                    <Text style={styles.otherText}>{a.label}</Text>
                  </PressableScale>
                ))}
              </View>
              <View style={styles.specialRow}>
                <Text style={styles.specialLabel}>OTHER FOULS</Text>
                {SPECIAL_FOULS.map((a) => (
                  <PressableScale key={a.kind} haptic="none" onPress={() => record(a.kind, selectedTeam)} style={styles.special} scaleTo={0.94}>
                    <Text style={[styles.specialText, a.kind === 'FOUL_D' && { color: palette.error }]}>{a.label}</Text>
                  </PressableScale>
                ))}
              </View>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeIn} style={styles.hintBox}>
              <Ionicons name="hand-left-outline" size={20} color={palette.muted} />
              <Text style={styles.hint}>Tap a player on either team, then tap what they did.</Text>
            </Animated.View>
          )}

          {/* Our bench */}
          <View style={styles.sectionRow}>
            <Text style={styles.section}>{abbreviation(teamName)} · BENCH</Text>
            <Text style={styles.sectionHint} numberOfLines={1}>
              {benchHint('us')}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bench}>
            {bench.map((p) => (
              <PressableScale
                key={p.id}
                haptic="none"
                onPress={() => handleBench(p)}
                style={[styles.benchChip, selectedTeam === 'us' && selectedOnCourt && styles.benchReady]}
              >
                <Text style={styles.benchJersey}>{p.jersey}</Text>
                <Text style={styles.benchName} numberOfLines={1}>
                  {shortName(p.name)}
                </Text>
                <Text style={styles.benchMin}>{formatClock(state.minutesSeconds[p.id] ?? 0)}</Text>
              </PressableScale>
            ))}
          </ScrollView>

          {/* Opponent bench, with a button to add a jersey that wasn't on the list */}
          {tracksOpp ? (
            <>
              <View style={styles.sectionRow}>
                <Text style={[styles.section, styles.sectionOpp]}>{abbreviation(opponentName)} · BENCH</Text>
                <Text style={styles.sectionHint} numberOfLines={1}>
                  {benchHint('opp')}
                </Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bench}>
                {oppBench.map((p) => (
                  <PressableScale
                    key={p.id}
                    haptic="none"
                    onPress={() => handleBench(p)}
                    style={[styles.benchChip, styles.benchChipOpp, selectedTeam === 'opp' && selectedOnCourt && styles.benchReadyOpp]}
                  >
                    <Text style={styles.benchJersey}>{p.jersey}</Text>
                    <Text style={styles.benchName} numberOfLines={1}>
                      {p.name ? shortName(p.name) : `#${p.jersey}`}
                    </Text>
                    <Text style={styles.benchMin}>{formatClock(state.minutesSeconds[p.id] ?? 0)}</Text>
                  </PressableScale>
                ))}
                <PressableScale haptic="tap" onPress={() => setAdding(true)} style={[styles.benchChip, styles.addChip]} accessibilityLabel="Add an opponent player">
                  <Ionicons name="add" size={24} color={palette.info} />
                  <Text style={[styles.benchName, { color: palette.info }]}>Add #</Text>
                </PressableScale>
              </ScrollView>
            </>
          ) : null}

          {/* Play-by-play */}
          <View style={styles.sectionRow}>
            <Text style={styles.section}>PLAY-BY-PLAY</Text>
            <PressableScale
              haptic="warning"
              onPress={actions.undo}
              disabled={state.events.length === 0}
              style={styles.undo}
            >
              <Ionicons name="arrow-undo" size={14} color={palette.text} />
              <Text style={styles.undoText}>Undo</Text>
            </PressableScale>
          </View>
          {recent.length === 0 ? <Text style={styles.empty}>No plays yet. Start the clock and go.</Text> : null}
          {recent.map((e) => {
            const assist = e.assistId ? everyone.get(e.assistId) : null;
            const made = MADE.includes(e.kind);
            const opp = e.team === 'opp';
            return (
              <Animated.View key={e.id} entering={FadeInDown.duration(250)} exiting={FadeOut} layout={LinearTransition} style={[styles.event, opp && styles.eventOpp]}>
                <View style={[styles.eventDot, { backgroundColor: opp ? palette.info : made ? palette.success : palette.accent }]} />
                <Text style={styles.eventTime}>
                  Q{e.period} {formatClock(e.clockSeconds)}
                </Text>
                <View style={styles.flex}>
                  <Text style={styles.eventWho} numberOfLines={1}>
                    {nameOf(e.playerId, e.team)}
                  </Text>
                  <Text style={styles.eventWhat} numberOfLines={1}>
                    {EVENT_TEXT[e.kind]}
                    {assist ? ` · assist #${assist.jersey}` : ''}
                  </Text>
                </View>
                {e.points > 0 ? <Text style={[styles.eventPts, opp && styles.eventPtsOpp]}>+{e.points}</Text> : null}
              </Animated.View>
            );
          })}
          {!state.ended ? (
            <PressableScale haptic="warning" onPress={endGame} style={styles.endBtn}>
              <Ionicons name="flag" size={18} color={palette.error} />
              <Text style={styles.endText}>End game</Text>
            </PressableScale>
          ) : null}
          <View style={styles.bottomPad} />
        </ScrollView>
      </SafeAreaView>

      {/* Assist sheet: teammates of the shooter who are on court. It opens in a Modal so it sits above
          the floating tab bar on iOS, which otherwise covers the bottom of the screen. */}
      <Modal visible={!!pendingShot} transparent animationType="none" statusBarTranslucent onRequestClose={actions.skipAssist}>
      {pendingShot ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.scrim}>
          <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown.duration(180)} style={styles.sheet}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>
              Who assisted?{' '}
              <Text style={{ color: pendingShot.team === 'opp' ? palette.info : palette.accent }}>
                {abbreviation(pendingShot.team === 'opp' ? opponentName : teamName)}
              </Text>
            </Text>
            <View style={styles.assistGrid}>
              {assistOptions.map((p) => (
                <PressableScale
                  key={p.id}
                  haptic="select"
                  onPress={() => actions.assignAssist(p.id)}
                  style={styles.assist}
                >
                  <Text style={[styles.assistJersey, pendingShot.team === 'opp' && { color: palette.info }]}>{p.jersey}</Text>
                  <Text style={styles.assistName} numberOfLines={1}>
                    {p.name ? shortName(p.name) : `#${p.jersey}`}
                  </Text>
                </PressableScale>
              ))}
            </View>
            <PressableScale haptic="tap" onPress={actions.skipAssist} style={styles.noAssist}>
              <Text style={styles.noAssistText}>No assist</Text>
            </PressableScale>
          </Animated.View>
        </Animated.View>
      ) : null}
      </Modal>

      <Modal visible={adding} transparent animationType="none" statusBarTranslucent onRequestClose={() => setAdding(false)}>
        {adding ? (
          <AddOpponentSheet
            opponentName={opponentName}
            taken={state.oppRoster.map((p) => p.jersey)}
            onAdd={addOpponent}
            onClose={() => setAdding(false)}
          />
        ) : null}
      </Modal>

      {/* Final score once the game has ended (in a Modal too, so Done is never under the tab bar) */}
      <Modal visible={state.ended} transparent animationType="none" statusBarTranslucent onRequestClose={onExit}>
      {state.ended ? (
        <Animated.View entering={FadeIn.duration(250)} style={styles.final}>
          <Text style={styles.finalKicker}>FINAL</Text>
          <Animated.Text entering={ZoomIn.springify().damping(12)} style={styles.finalScore}>
            {ourPoints}–{theirPoints}
          </Animated.Text>
          <Text style={styles.finalTeams}>
            {teamName} vs {opponentName}
          </Text>
          <SyncBadge status={sync.status} pending={sync.pending} />
          <Text style={styles.finalNote}>
            {sync.pending === 0
              ? 'Every stat is saved on the server. The result is on the Fixtures tab.'
              : 'Saved on this phone. It uploads automatically as soon as there is a connection, even if you leave this screen.'}
          </Text>
          <PressableScale haptic="tap" onPress={onExit} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </PressableScale>
        </Animated.View>
      ) : null}
      </Modal>
    </View>
  );
}

// Adds an opponent jersey during the game. Several can be added in a row; it stays open until closed.
function AddOpponentSheet({
  opponentName,
  taken,
  onAdd,
  onClose,
}: {
  opponentName: string;
  taken: number[];
  onAdd: (jersey: number, name: string) => void;
  onClose: () => void;
}) {
  const [jersey, setJersey] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [added, setAdded] = useState<number[]>([]);

  function add() {
    if (!/^\d{1,2}$/.test(jersey)) {
      haptics.warning();
      return setError('Type their jersey number (0 to 99).');
    }
    const n = Number(jersey);
    if (taken.includes(n)) {
      haptics.warning();
      return setError(`#${n} is already listed.`);
    }
    haptics.success();
    onAdd(n, name);
    setAdded((a) => [...a, n]);
    setJersey('');
    setName('');
    setError('');
  }

  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.scrim}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View entering={SlideInDown.springify().damping(18)} style={styles.sheet}>
          <View style={styles.grabber} />
          <Text style={styles.sheetTitle}>Add a {opponentName} player</Text>
          <Text style={styles.sheetBody}>New players go straight on court while they have fewer than five out there.</Text>
          <View style={styles.addRow}>
            <View style={styles.addJerseyBox}>
              <Text style={styles.addHash}>#</Text>
              <TextInput
                value={jersey}
                onChangeText={(v) => setJersey(v.replace(/\D/g, '').slice(0, 2))}
                keyboardType="number-pad"
                maxLength={2}
                autoFocus
                placeholder="23"
                placeholderTextColor={palette.faint}
                selectionColor={palette.info}
                style={styles.addJersey}
                onSubmitEditing={add}
                accessibilityLabel="Jersey number"
              />
            </View>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name (optional)"
              placeholderTextColor={palette.faint}
              selectionColor={palette.info}
              style={styles.addName}
              maxLength={60}
              onSubmitEditing={add}
              accessibilityLabel="Name"
            />
          </View>
          {error ? <Text style={styles.addError}>{error}</Text> : null}
          {added.length > 0 ? <Text style={styles.addDone}>Added {added.map((n) => `#${n}`).join(', ')}</Text> : null}
          <View style={styles.addButtons}>
            <PressableScale haptic="tap" onPress={onClose} style={[styles.noAssist, styles.flex]}>
              <Text style={styles.noAssistText}>Done</Text>
            </PressableScale>
            <PressableScale haptic="none" onPress={add} style={[styles.addBtn, styles.flex]}>
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={styles.addBtnText}>Add</Text>
            </PressableScale>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

function FoulDots({ fouls, active }: { fouls: number; active?: boolean }) {
  return (
    <View style={styles.fouls}>
      {Array.from({ length: 5 }, (_, i) => (
        <View
          key={i}
          style={[styles.foul, { backgroundColor: i < fouls ? (active ? '#fff' : fouls >= 4 ? palette.error : palette.warning) : active ? 'rgba(255,255,255,0.25)' : palette.raised }]}
        />
      ))}
    </View>
  );
}

// Team fouls this quarter; from the 5th, the other team shoots free throws (FIBA penalty).
function TeamFouls({ count, right }: { count: number; right?: boolean }) {
  const penalty = inPenalty(count);
  return (
    <View style={[styles.teamFouls, right && styles.teamFoulsRight]}>
      <Text style={[styles.teamFoulsText, penalty && { color: palette.error }]} numberOfLines={1}>
        FOULS {count}
      </Text>
      {penalty ? (
        <Text style={styles.penalty} numberOfLines={1}>
          PENALTY
        </Text>
      ) : null}
    </View>
  );
}

function PlayerTileBody({
  player,
  points,
  fouls,
  minutes,
  active,
  out,
}: {
  player: Player;
  points: number;
  fouls: number;
  minutes: number;
  active?: boolean;
  out?: FoulRecord['out'];
}) {
  const fg = active ? '#fff' : palette.text;
  const sub = active ? 'rgba(255,255,255,0.8)' : palette.muted;
  return (
    <>
      <View style={styles.tileTop}>
        <Text style={[styles.tileJersey, { color: fg }]}>{player.jersey}</Text>
        <Text style={[styles.tilePts, { color: fg }]}>{points}</Text>
      </View>
      <Text style={[styles.tileName, { color: fg }, out && !active && styles.outText]} numberOfLines={1}>
        {out ? (out === 'EJECTED' ? 'EJECTED' : 'FOULED OUT') : shortName(player.name)}
      </Text>
      <View style={styles.tileBottom}>
        <Text style={[styles.tileMeta, { color: sub }]}>{formatClock(minutes)}</Text>
        <FoulDots fouls={fouls} active={active} />
      </View>
    </>
  );
}

function PadLine({ events, playerId, minutes }: { events: Parameters<typeof playerLine>[0]; playerId: string; minutes: Record<string, number> }) {
  const l = playerLine(events, playerId, minutes);
  const items: [string, string][] = [
    ['PTS', String(l.points)],
    ['REB', String(l.reb)],
    ['AST', String(l.ast)],
    ['FG', `${l.fgm}/${l.fga}`],
    ['3P', `${l.threeMade}/${l.threeAtt}`],
    ['FT', `${l.ftm}/${l.fta}`],
  ];
  return (
    <View style={styles.line}>
      {items.map(([k, v]) => (
        <View key={k} style={styles.lineItem}>
          <Text style={styles.lineValue}>{v}</Text>
          <Text style={styles.lineKey}>{k}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  content: { padding: 16, gap: 12 },

  board: { borderRadius: 26, padding: 18, gap: 14, borderWidth: 1, borderColor: 'rgba(255,107,26,0.25)' },
  boardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exit: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)' },
  exitText: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  sync: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, height: 26 },
  syncText: { fontSize: 11, fontWeight: '800' },
  endBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 16, borderWidth: 1, borderColor: palette.error, backgroundColor: palette.errorSoft, marginTop: 8 },
  endText: { color: palette.error, fontSize: 15, fontWeight: '800' },
  final: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,6,10,0.92)', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  finalKicker: { color: palette.accent, fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  finalScore: { color: palette.text, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'] },
  finalTeams: { color: palette.muted, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  finalNote: { color: palette.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  doneBtn: { height: 52, borderRadius: 16, paddingHorizontal: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accent, marginTop: 6 },
  doneText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  liveText: { color: palette.error, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  pausedText: { color: palette.muted },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  teamCol: { flex: 1 },
  right: { alignItems: 'flex-end' },
  teamAbbr: { color: palette.muted, fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  score: { color: palette.text, fontSize: 64, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -2, lineHeight: 70 },
  scoreOpp: { color: palette.text },
  clockCol: { alignItems: 'center', paddingHorizontal: 6 },
  period: { color: palette.accent, fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  clock: { color: palette.text, fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'] },
  clockLow: { color: palette.error },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  periods: { flex: 1, flexDirection: 'row', gap: 6 },
  periodBtn: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  periodOn: { backgroundColor: palette.accentSoft, borderWidth: 1, borderColor: palette.accent },
  periodText: { color: palette.muted, fontSize: 13, fontWeight: '800' },
  periodTextOn: { color: palette.accent },
  playWrap: { borderRadius: 30, shadowColor: palette.accent, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  play: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },

  oppRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  oppLabel: { color: palette.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1, width: 84 },
  oppBtn: { flex: 1, height: 48, borderRadius: 14, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center' },
  oppText: { color: palette.text, fontSize: 18, fontWeight: '900' },
  trackOpp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(77,163,255,0.35)', backgroundColor: palette.infoSoft },
  trackOppText: { color: palette.info, fontSize: 13, fontWeight: '800' },
  teamAbbrOpp: { color: palette.info },
  sectionOpp: { color: palette.info },
  oppCourt: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  oppChip: { width: '15.2%', flexGrow: 1, minWidth: 50, height: 70, borderRadius: 14, backgroundColor: palette.surface, borderWidth: 1, borderColor: 'rgba(77,163,255,0.3)', alignItems: 'center', justifyContent: 'center', gap: 2 },
  oppChipOn: { backgroundColor: palette.info, borderColor: palette.info },
  oppChipUnknown: { borderStyle: 'dashed' },
  oppChipJersey: { color: palette.text, fontSize: 22, fontWeight: '900', lineHeight: 24 },
  oppChipPts: { color: palette.muted, fontSize: 10, fontWeight: '800' },
  onText: { color: '#fff' },
  padOpp: { borderColor: 'rgba(77,163,255,0.45)' },
  padTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamPill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  teamPillUs: { backgroundColor: palette.accentSoft },
  teamPillOpp: { backgroundColor: palette.infoSoft },
  teamPillText: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  benchChipOpp: { borderColor: 'rgba(77,163,255,0.25)' },
  benchReadyOpp: { borderColor: palette.info, borderStyle: 'dashed' },
  addChip: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: palette.info },
  eventOpp: { borderLeftWidth: 3, borderLeftColor: palette.info },
  sheetBody: { color: palette.muted, fontSize: 14, lineHeight: 20, marginTop: -6 },
  addRow: { flexDirection: 'row', gap: 8 },
  addJerseyBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.raised, borderRadius: 16, borderWidth: 1.5, borderColor: palette.info, paddingHorizontal: 10, height: 58, width: 92 },
  addHash: { color: palette.faint, fontSize: 18, fontWeight: '900' },
  addJersey: { flex: 1, color: palette.text, fontSize: 26, fontWeight: '900', textAlign: 'center', padding: 0 },
  addName: { flex: 1, height: 58, backgroundColor: palette.raised, borderRadius: 16, borderWidth: 1.5, borderColor: palette.border, paddingHorizontal: 14, color: palette.text, fontSize: 15, fontWeight: '600' },
  addError: { color: palette.error, fontSize: 13, fontWeight: '700' },
  addDone: { color: palette.success, fontSize: 13, fontWeight: '700' },
  addButtons: { flexDirection: 'row', gap: 10 },
  addBtn: { height: 52, borderRadius: 16, backgroundColor: palette.info, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  addBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 4 },
  section: { color: palette.text, fontSize: 13, fontWeight: '900', letterSpacing: 1.4 },
  sectionHint: { color: palette.muted, fontSize: 12, flexShrink: 1, textAlign: 'right' },

  court: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileWrap: { width: '31.8%', flexGrow: 1 },
  tile: { borderRadius: 18, padding: 12, gap: 4, minHeight: 96 },
  tileIdle: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  tileFoul: { borderColor: palette.error },
  tileOut: { opacity: 0.6, borderStyle: 'dashed', borderColor: palette.error },
  outText: { color: palette.error, fontWeight: '900' },
  teamFouls: { alignItems: 'flex-start', gap: 4, marginTop: 2 },
  teamFoulsRight: { alignItems: 'flex-end' },
  teamFoulsText: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  penalty: { color: '#fff', backgroundColor: palette.error, fontSize: 9, fontWeight: '900', letterSpacing: 1, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: 'hidden' },
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: palette.warningSoft, borderWidth: 1, borderColor: palette.warning },
  warnSevere: { backgroundColor: palette.errorSoft, borderColor: palette.error },
  warnText: { flex: 1, color: palette.text, fontSize: 14, fontWeight: '700' },
  specialRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  specialLabel: { color: palette.faint, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginRight: 2 },
  special: { flex: 1, height: 36, borderRadius: 12, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center' },
  specialText: { color: palette.muted, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  tileJersey: { fontSize: 28, fontWeight: '900', lineHeight: 30 },
  tilePts: { fontSize: 16, fontWeight: '900' },
  tileName: { fontSize: 13, fontWeight: '700' },
  tileBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tileMeta: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  fouls: { flexDirection: 'row', gap: 2 },
  foul: { width: 5, height: 5, borderRadius: 3 },

  // borderStyle is explicit because Android keeps the dashed style of the hint box this replaces.
  pad: { backgroundColor: palette.surface, borderRadius: 24, borderWidth: 1, borderStyle: 'solid', borderColor: palette.border, padding: 14, gap: 10 },
  padHead: { gap: 10, marginBottom: 2 },
  padTitle: { color: palette.text, fontSize: 18, fontWeight: '900' },
  line: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: palette.background, borderRadius: 14, paddingVertical: 8 },
  lineItem: { flex: 1, alignItems: 'center' },
  lineValue: { color: palette.text, fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  lineKey: { color: palette.faint, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  shotRow: { flexDirection: 'row', gap: 8 },
  shot: { flex: 1, height: 60, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5 },
  made: { backgroundColor: palette.successSoft, borderColor: 'rgba(46,212,122,0.4)' },
  miss: { backgroundColor: palette.errorSoft, borderColor: 'rgba(255,90,95,0.35)' },
  shotText: { fontSize: 18, fontWeight: '900' },
  otherGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  other: { width: '31.5%', flexGrow: 1, height: 54, borderRadius: 14, backgroundColor: palette.raised, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', gap: 2 },
  otherText: { color: palette.text, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center', padding: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: palette.borderStrong },
  hint: { color: palette.muted, fontSize: 14 },

  bench: { gap: 8, paddingRight: 8 },
  benchChip: { width: 92, backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, padding: 10, gap: 2 },
  benchReady: { borderColor: palette.accent, borderStyle: 'dashed' },
  benchJersey: { color: palette.text, fontSize: 22, fontWeight: '900' },
  benchName: { color: palette.text, fontSize: 12, fontWeight: '700' },
  benchMin: { color: palette.muted, fontSize: 11, fontVariant: ['tabular-nums'] },

  undo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 32, borderRadius: 10, backgroundColor: palette.raised },
  undoText: { color: palette.text, fontSize: 13, fontWeight: '700' },
  empty: { color: palette.muted, fontSize: 14, textAlign: 'center', paddingVertical: 12 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.surface, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  eventDot: { width: 8, height: 8, borderRadius: 4 },
  eventTime: { color: palette.faint, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'], width: 62 },
  eventWho: { color: palette.text, fontSize: 14, fontWeight: '800' },
  eventWhat: { color: palette.muted, fontSize: 12 },
  eventPts: { color: palette.success, fontSize: 16, fontWeight: '900' },
  eventPtsOpp: { color: palette.info },
  // Room below the play-by-play so the floating tab bar on iOS never covers Undo or the last plays.
  bottomPad: { height: Platform.OS === 'ios' ? 110 : 24 },

  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 36, gap: 14, borderWidth: 1, borderColor: palette.border },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: palette.borderStrong },
  sheetTitle: { color: palette.text, fontSize: 22, fontWeight: '900' },
  assistGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assist: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.raised, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: palette.border },
  assistJersey: { color: palette.accent, fontSize: 24, fontWeight: '900', minWidth: 32 },
  assistName: { color: palette.text, fontSize: 15, fontWeight: '700', flex: 1 },
  noAssist: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.borderStrong },
  noAssistText: { color: palette.muted, fontSize: 16, fontWeight: '700' },
});
