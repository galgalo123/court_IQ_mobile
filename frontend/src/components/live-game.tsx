import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, SlideInDown, SlideOutDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons, PressableScale, PulseDot, type IconName } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { playerLine, teamPoints } from '@/features/game/stats';
import type { SyncStatus } from '@/features/game/sync';
import type { GameState, Player, StatKind } from '@/features/game/types';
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
  FOUL: 'Foul',
};

const MADE: StatKind[] = ['FG2_MADE', 'FG3_MADE', 'FT_MADE'];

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

// The live game: scoreboard, players on court, stat pad, bench and play-by-play. Everything is saved on
// the phone as it happens and uploaded whenever there is a connection.
export function LiveGame({
  fixtureId,
  userId,
  saved,
  roster,
  starters,
  opponent,
  teamName,
  onExit,
}: {
  fixtureId: number;
  userId: number;
  saved: GameState | null;
  roster: Player[];
  starters: string[];
  opponent: string;
  teamName: string;
  onExit: () => void;
}) {
  const { state, actions, sync } = useGame({ fixtureId, roster, starters, saved, userId });
  const opponentName = opponent;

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
  const selected = state.roster.find((p) => p.id === state.selectedPlayerId) ?? null;
  const selectedOnCourt = selected !== null && onCourt.some((p) => p.id === selected.id);
  const pending = state.pendingAssistEventId !== null;

  const names = useMemo(() => new Map(state.roster.map((p) => [p.id, p] as const)), [state.roster]);
  const ourPoints = teamPoints(state.events, 'us');
  const theirPoints = teamPoints(state.events, 'opp');
  const recent = [...state.events].reverse().slice(0, 8);
  const assistOptions = onCourt.filter((p) => p.id !== selected?.id);

  function record(kind: StatKind, team: 'us' | 'opp') {
    if (MADE.includes(kind)) haptics.success();
    else haptics.press();
    actions.record(kind, team);
  }

  function handleBench(p: Player) {
    haptics.heavy();
    if (selectedOnCourt && selected) actions.sub(p.id, selected.id);
    else if (onCourt.length < 5) actions.sub(p.id, null);
  }

  const benchHint = selectedOnCourt
    ? `Tap a bench player to sub in for #${selected?.jersey}`
    : onCourt.length < 5
      ? 'Tap a player to bring them on'
      : 'Select a player on court, then tap who comes in';

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.court} style={styles.glow} pointerEvents="none" />
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
                </View>

                <View style={styles.clockCol}>
                  <Text style={styles.period}>Q{state.period}</Text>
                  <Text style={[styles.clock, state.clockSeconds <= 60 && styles.clockLow]}>{formatClock(state.clockSeconds)}</Text>
                </View>

                <View style={[styles.teamCol, styles.right]}>
                  <Text style={styles.teamAbbr}>{abbreviation(opponentName)}</Text>
                  <Animated.Text key={`opp-${theirPoints}`} entering={ZoomIn.springify().damping(10)} style={[styles.score, styles.scoreOpp]}>
                    {theirPoints}
                  </Animated.Text>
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

          {/* Opponent scoring */}
          <View style={styles.oppRow}>
            <Text style={styles.oppLabel}>{opponentName.toUpperCase()}</Text>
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

          {/* On court */}
          <View style={styles.sectionRow}>
            <Text style={styles.section}>ON COURT</Text>
            <Text style={styles.sectionHint}>{onCourt.length}/5 · tap to select</Text>
          </View>
          <Animated.View layout={LinearTransition.springify()} style={styles.court}>
            {onCourt.map((p) => {
              const active = p.id === state.selectedPlayerId;
              const line = playerLine(state.events, p.id, state.minutesSeconds);
              return (
                <PressableScale key={p.id} haptic="select" onPress={() => actions.selectPlayer(p.id)} style={styles.tileWrap}>
                  {active ? (
                    <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
                      <PlayerTileBody player={p} points={line.points} fouls={line.fouls} minutes={line.minutesSeconds} active />
                    </LinearGradient>
                  ) : (
                    <View style={[styles.tile, styles.tileIdle, line.fouls >= 4 && styles.tileFoul]}>
                      <PlayerTileBody player={p} points={line.points} fouls={line.fouls} minutes={line.minutesSeconds} />
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </Animated.View>

          {/* Stat pad */}
          {selected && selectedOnCourt ? (
            <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.pad}>
              <View style={styles.padHead}>
                <Text style={styles.padTitle}>
                  #{selected.jersey} {selected.name}
                </Text>
                <PadLine events={state.events} playerId={selected.id} minutes={state.minutesSeconds} />
              </View>
              {SHOTS.map(([made, miss]) => (
                <View key={made.kind} style={styles.shotRow}>
                  <PressableScale haptic="none" onPress={() => record(made.kind, 'us')} style={[styles.shot, styles.made]} scaleTo={0.94}>
                    <Ionicons name="checkmark-circle" size={22} color={palette.success} />
                    <Text style={[styles.shotText, { color: palette.success }]}>{made.label}</Text>
                  </PressableScale>
                  <PressableScale haptic="none" onPress={() => record(miss.kind, 'us')} style={[styles.shot, styles.miss]} scaleTo={0.94}>
                    <Ionicons name="close-circle" size={22} color={palette.error} />
                    <Text style={[styles.shotText, { color: palette.error }]}>{miss.label}</Text>
                  </PressableScale>
                </View>
              ))}
              <View style={styles.otherGrid}>
                {OTHER.map((a) => (
                  <PressableScale key={a.kind} haptic="none" onPress={() => record(a.kind, 'us')} style={styles.other} scaleTo={0.94}>
                    {a.icon ? <Ionicons name={a.icon} size={18} color={palette.text} /> : null}
                    <Text style={styles.otherText}>{a.label}</Text>
                  </PressableScale>
                ))}
              </View>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeIn} style={styles.hintBox}>
              <Ionicons name="hand-left-outline" size={20} color={palette.muted} />
              <Text style={styles.hint}>Tap a player on court, then tap what they did.</Text>
            </Animated.View>
          )}

          {/* Bench */}
          <View style={styles.sectionRow}>
            <Text style={styles.section}>BENCH</Text>
            <Text style={styles.sectionHint} numberOfLines={1}>
              {benchHint}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bench}>
            {bench.map((p) => (
              <PressableScale key={p.id} haptic="none" onPress={() => handleBench(p)} style={[styles.benchChip, selectedOnCourt && styles.benchReady]}>
                <Text style={styles.benchJersey}>{p.jersey}</Text>
                <Text style={styles.benchName} numberOfLines={1}>
                  {shortName(p.name)}
                </Text>
                <Text style={styles.benchMin}>{formatClock(state.minutesSeconds[p.id] ?? 0)}</Text>
              </PressableScale>
            ))}
          </ScrollView>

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
            const p = e.playerId ? names.get(e.playerId) : null;
            const who = e.team === 'us' ? (p ? `#${p.jersey} ${shortName(p.name)}` : teamName) : opponentName;
            const assist = e.assistId ? names.get(e.assistId) : null;
            const made = MADE.includes(e.kind);
            return (
              <Animated.View key={e.id} entering={FadeInDown.duration(250)} exiting={FadeOut} layout={LinearTransition} style={styles.event}>
                <View style={[styles.eventDot, { backgroundColor: e.team === 'opp' ? palette.faint : made ? palette.success : palette.accent }]} />
                <Text style={styles.eventTime}>
                  Q{e.period} {formatClock(e.clockSeconds)}
                </Text>
                <View style={styles.flex}>
                  <Text style={styles.eventWho} numberOfLines={1}>
                    {who}
                  </Text>
                  <Text style={styles.eventWhat} numberOfLines={1}>
                    {EVENT_TEXT[e.kind]}
                    {assist ? ` · assist #${assist.jersey}` : ''}
                  </Text>
                </View>
                {e.points > 0 ? <Text style={[styles.eventPts, e.team === 'opp' && styles.eventPtsOpp]}>+{e.points}</Text> : null}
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

      {/* Assist sheet */}
      {pending ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.scrim}>
          <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown.duration(180)} style={styles.sheet}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>Who assisted?</Text>
            <View style={styles.assistGrid}>
              {assistOptions.map((p) => (
                <PressableScale
                  key={p.id}
                  haptic="select"
                  onPress={() => actions.assignAssist(p.id)}
                  style={styles.assist}
                >
                  <Text style={styles.assistJersey}>{p.jersey}</Text>
                  <Text style={styles.assistName} numberOfLines={1}>
                    {shortName(p.name)}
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

      {/* Final score once the game has ended */}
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
    </View>
  );
}

function PlayerTileBody({ player, points, fouls, minutes, active }: { player: Player; points: number; fouls: number; minutes: number; active?: boolean }) {
  const fg = active ? '#fff' : palette.text;
  const sub = active ? 'rgba(255,255,255,0.8)' : palette.muted;
  return (
    <>
      <View style={styles.tileTop}>
        <Text style={[styles.tileJersey, { color: fg }]}>{player.jersey}</Text>
        <Text style={[styles.tilePts, { color: fg }]}>{points}</Text>
      </View>
      <Text style={[styles.tileName, { color: fg }]} numberOfLines={1}>
        {shortName(player.name)}
      </Text>
      <View style={styles.tileBottom}>
        <Text style={[styles.tileMeta, { color: sub }]}>{formatClock(minutes)}</Text>
        <View style={styles.fouls}>
          {Array.from({ length: 5 }, (_, i) => (
            <View
              key={i}
              style={[styles.foul, { backgroundColor: i < fouls ? (active ? '#fff' : fouls >= 4 ? palette.error : palette.warning) : active ? 'rgba(255,255,255,0.25)' : palette.raised }]}
            />
          ))}
        </View>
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
  scoreOpp: { color: palette.muted },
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

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 4 },
  section: { color: palette.text, fontSize: 13, fontWeight: '900', letterSpacing: 1.4 },
  sectionHint: { color: palette.muted, fontSize: 12, flexShrink: 1, textAlign: 'right' },

  court: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileWrap: { width: '31.8%', flexGrow: 1 },
  tile: { borderRadius: 18, padding: 12, gap: 4, minHeight: 96 },
  tileIdle: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  tileFoul: { borderColor: palette.error },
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
  eventPtsOpp: { color: palette.muted },
  bottomPad: { height: 24 },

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
