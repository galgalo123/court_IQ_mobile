import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Badge, Card, EmptyState, ErrorText, GhostButton, IconButton, Ionicons, PulseDot, Reveal, Segmented, type IconName } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { formatWhen } from '@/features/fixtures';
import { buildBoxScore, minutes, pct, tracksOpponent, trueShooting, UNKNOWN, type PlayerBox, type PlayLine, type TeamBox } from '@/features/game/boxscore';
import { leagueName } from '@/features/league';
import { useFixtures } from '@/lib/use-fixtures';
import { shareBoxScore } from '@/lib/share-box-score';
import { useGameLog } from '@/lib/use-game-log';
import { Ring } from '@/components/charts';
import { GameFilm } from '@/components/game-film';

type Tab = 'box' | 'team' | 'leaders' | 'plays';
type Side = 'us' | 'opp';
type Person = { jersey: number | string; name: string };

const PLAY_TEXT: Record<string, string> = {
  FG2_MADE: 'made a 2-pointer',
  FG2_MISS: 'missed a 2-pointer',
  FG3_MADE: 'made a 3-pointer',
  FG3_MISS: 'missed a 3-pointer',
  FT_MADE: 'made a free throw',
  FT_MISS: 'missed a free throw',
  OREB: 'offensive rebound',
  DREB: 'defensive rebound',
  STL: 'steal',
  BLK: 'block',
  TO: 'turnover',
  FOUL: 'personal foul',
  FOUL_T: 'technical foul',
  FOUL_U: 'unsportsmanlike foul',
  FOUL_D: 'disqualifying foul',
};

const PLAY_ICON: Record<string, IconName> = {
  FG2_MADE: 'basketball', FG3_MADE: 'basketball', FT_MADE: 'basketball',
  FG2_MISS: 'close-circle-outline', FG3_MISS: 'close-circle-outline', FT_MISS: 'close-circle-outline',
  OREB: 'arrow-up-circle', DREB: 'arrow-down-circle', STL: 'hand-left', BLK: 'hand-right',
  TO: 'swap-horizontal', FOUL: 'flag', FOUL_T: 'flag', FOUL_U: 'warning', FOUL_D: 'ban', SUB: 'repeat',
};

const COLUMNS: { key: string; label: string; width: number; value: (p: PlayerBox) => string }[] = [
  { key: 'min', label: 'MIN', width: 52, value: (p) => minutes(p.min) },
  { key: 'pts', label: 'PTS', width: 44, value: (p) => String(p.pts) },
  { key: 'reb', label: 'REB', width: 44, value: (p) => String(p.oreb + p.dreb) },
  { key: 'ast', label: 'AST', width: 44, value: (p) => String(p.ast) },
  { key: 'fg', label: 'FG', width: 52, value: (p) => `${p.fgm}-${p.fga}` },
  { key: '3p', label: '3P', width: 52, value: (p) => `${p.tpm}-${p.tpa}` },
  { key: 'ft', label: 'FT', width: 52, value: (p) => `${p.ftm}-${p.fta}` },
  { key: 'oreb', label: 'OR', width: 40, value: (p) => String(p.oreb) },
  { key: 'dreb', label: 'DR', width: 40, value: (p) => String(p.dreb) },
  { key: 'stl', label: 'STL', width: 44, value: (p) => String(p.stl) },
  { key: 'blk', label: 'BLK', width: 44, value: (p) => String(p.blk) },
  { key: 'tov', label: 'TO', width: 40, value: (p) => String(p.tov) },
  { key: 'pf', label: 'PF', width: 40, value: (p) => String(p.pf) },
  { key: 'pm', label: '+/-', width: 48, value: (p) => (p.plusMinus > 0 ? `+${p.plusMinus}` : String(p.plusMinus)) },
  { key: 'ts', label: 'TS%', width: 52, value: (p) => trueShooting(p) },
];

function clock(seconds: number | null) {
  if (seconds === null) return '';
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
}

// One game for everyone on the team: live score while it's being recorded, then the full box score.
export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fixtureId = Number(id);
  const { user } = useAuth();
  const photos = usePhotos();
  const { fixtures } = useFixtures();
  const { log, lineup, opponents, error, updatedAt } = useGameLog(fixtureId);
  const [tab, setTab] = useState<Tab>('box');
  const [side, setSide] = useState<Side>('us');

  const fixture = fixtures?.find((f) => f.id === fixtureId) ?? null;
  const box = useMemo(() => (log ? buildBoxScore(log.events) : null), [log]);
  const people = useMemo(() => new Map<number, Person>(lineup.map((l) => [l.rosterPlayerId, l] as const)), [lineup]);
  // Opponents are keyed by jersey number; plays the manager couldn't attribute go to "Unknown".
  const oppPeople = useMemo(() => {
    const map = new Map<number, Person>(opponents.map((o) => [o.jersey, { jersey: o.jersey, name: o.name ?? `Player #${o.jersey}` }] as const));
    map.set(UNKNOWN, { jersey: '?', name: 'Unidentified' });
    return map;
  }, [opponents]);
  const myRosterId = lineup.find((l) => l.userId === user?.serverId)?.rosterPlayerId ?? null;

  const teamName = user?.team.name ?? 'Us';
  const status = log?.status ?? fixture?.status ?? 'SCHEDULED';
  const live = status === 'LIVE';
  const hasStats = (log?.events.length ?? 0) > 0;
  const usScore = box && hasStats ? box.usScore : (fixture?.teamScore ?? 0);
  const oppScore = box && hasStats ? box.oppScore : (fixture?.opponentScore ?? 0);

  const opponentName = fixture?.opponent ?? 'Opponent';
  const nameOf = (rid: number | null) => {
    if (rid === null) return teamName;
    const p = people.get(rid);
    return p ? `#${p.jersey} ${p.name}` : 'Player';
  };
  const oppNameOf = (jersey: number | null) => {
    if (jersey === null || jersey === UNKNOWN) return opponentName;
    const o = opponents.find((x) => x.jersey === jersey);
    return o?.name ? `#${jersey} ${o.name}` : `${opponentName} #${jersey}`;
  };
  const tracksOpp = box ? tracksOpponent(box) : false;
  const share = () => {
    if (!box) return;
    shareBoxScore({
      teamName,
      opponentName,
      league: fixture ? leagueName(fixture.leagueId) : 'Game',
      when: fixture ? formatWhen(fixture.startsAt) : '',
      box,
      tracksOpp,
      nameOf,
      oppNameOf,
    }).catch(() => {});
  };
  const showOpp = side === 'opp' && tracksOpp;
  const shown = box ? (showOpp ? box.oppTeam : box.team) : null;

  return (
    <View style={styles.screen}>
      <LinearGradient colors={live ? gradients.live : gradients.court} style={styles.glow} pointerEvents="none" />
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <View style={styles.topBar}>
          <IconButton icon="arrow-back" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Text style={styles.topTitle} numberOfLines={1}>
            {fixture ? leagueName(fixture.leagueId) : 'Game'}
          </Text>
          {box && hasStats ? (
            <IconButton
              icon="share-outline"
              accessibilityLabel="Share the box score as a PDF"
              onPress={share}
            />
          ) : (
            <View style={styles.topSpacer} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Scoreboard */}
          <Animated.View entering={FadeInDown.duration(400)}>
            <LinearGradient colors={['#1F1410', '#13151D']} style={styles.board}>
              <View style={styles.boardTop}>
                {live ? (
                  <View style={styles.liveTag}>
                    <PulseDot />
                    <Text style={styles.liveText}>LIVE · Q{box?.period ?? 1}</Text>
                  </View>
                ) : (
                  <Badge label={status === 'FINAL' ? 'FINAL' : status} tone={status === 'FINAL' ? 'success' : 'neutral'} />
                )}
                {fixture ? <Text style={styles.when}>{formatWhen(fixture.startsAt)}</Text> : null}
              </View>
              <View style={styles.scoreRow}>
                <View style={styles.side}>
                  <Avatar name={teamName} size={48} uri={photos.teamLogo} square={!!photos.teamLogo} />
                  <Text style={styles.team} numberOfLines={2}>
                    {teamName}
                  </Text>
                </View>
                <View style={styles.scoreMid}>
                  <Animated.Text key={`s-${usScore}-${oppScore}`} entering={ZoomIn.springify().damping(12)} style={styles.score}>
                    {usScore}
                    <Text style={styles.dash}> – </Text>
                    {oppScore}
                  </Animated.Text>
                  {live && box?.clockSeconds !== null ? <Text style={styles.clock}>{clock(box?.clockSeconds ?? null)}</Text> : null}
                </View>
                <View style={styles.side}>
                  <Avatar name={fixture?.opponent ?? 'Opponent'} size={48} />
                  <Text style={styles.team} numberOfLines={2}>
                    {fixture?.opponent ?? 'Opponent'}
                  </Text>
                </View>
              </View>

              {box && hasStats ? (
                <View style={styles.quarters}>
                  <View style={styles.qRow}>
                    <Text style={[styles.qCell, styles.qName]} />
                    {box.periods.map((p) => (
                      <Text key={p.period} style={[styles.qCell, styles.qHead]}>
                        {p.period > 4 ? `OT${p.period - 4}` : `Q${p.period}`}
                      </Text>
                    ))}
                  </View>
                  {(['us', 'opp'] as const).map((side) => (
                    <View key={side} style={styles.qRow}>
                      <Text style={[styles.qCell, styles.qName]} numberOfLines={1}>
                        {side === 'us' ? teamName : (fixture?.opponent ?? 'Opp')}
                      </Text>
                      {box.periods.map((p) => (
                        <Text key={p.period} style={styles.qCell}>
                          {p[side]}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              ) : null}
            </LinearGradient>
          </Animated.View>

          {live && updatedAt ? (
            <Text style={styles.refresh}>
              <Ionicons name="sync" size={11} color={palette.faint} /> Updates every 5 seconds
            </Text>
          ) : null}

          <ErrorText>{error}</ErrorText>
          {!log && !error ? <ActivityIndicator color={palette.accent} /> : null}

          {box && hasStats ? <GhostButton label="Share box score (PDF)" icon="share-outline" tone="accent" onPress={share} /> : null}
          {status === 'FINAL' ? <GameFilm fixtureId={fixtureId} /> : null}

          {log && !hasStats ? (
            <EmptyState
              icon="stats-chart"
              title={status === 'SCHEDULED' ? 'Not started yet' : 'No stats recorded'}
              body={
                status === 'SCHEDULED'
                  ? 'The score and box score appear here as soon as the manager starts recording.'
                  : 'This result was entered without live recording, so there is no box score.'
              }
            />
          ) : null}

          {box && hasStats ? (
            <>
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'box', label: 'Box' },
                  { value: 'team', label: 'Team stats' },
                  { value: 'leaders', label: 'Leaders' },
                  { value: 'plays', label: 'Plays' },
                ]}
              />

              {tab === 'box' && tracksOpp ? (
                <Segmented
                  value={side}
                  onChange={setSide}
                  options={[
                    { value: 'us', label: teamName },
                    { value: 'opp', label: opponentName },
                  ]}
                />
              ) : null}
              {tab === 'box' ? (
                <BoxTable
                  key={showOpp ? 'opp' : 'us'}
                  box={showOpp ? box.oppPlayers : box.players}
                  totals={showOpp ? box.oppTeam : box.team}
                  people={showOpp ? oppPeople : people}
                  onCourt={live ? (showOpp ? box.oppOnCourt : box.onCourt) : []}
                  me={showOpp ? null : myRosterId}
                  opponent={showOpp}
                />
              ) : null}
              {tab === 'box' && shown ? (
                <Card key={showOpp ? 'opp-rings' : 'us-rings'} style={styles.rings}>
                  <Ring label="Field goals" made={shown.fgm} attempts={shown.fga} size={84} color={showOpp ? palette.info : palette.accent} />
                  <Ring label="3-pointers" made={shown.tpm} attempts={shown.tpa} size={84} delay={120} color={palette.violet} />
                  <Ring label="Free throws" made={shown.ftm} attempts={shown.fta} size={84} delay={240} color={palette.success} />
                </Card>
              ) : null}
              {tab === 'box' && !tracksOpp ? (
                <Text style={styles.muted}>Only {opponentName}’s score was recorded in this game.</Text>
              ) : null}

              {tab === 'team' ? (
                <TeamCompare us={box.team} opp={box.oppTeam} usScore={box.usScore} oppScore={box.oppScore} teamName={teamName} opponentName={opponentName} detailed={tracksOpp} />
              ) : null}

              {tab === 'leaders' ? (
                <>
                  <Text style={styles.leadersHead}>{teamName.toUpperCase()}</Text>
                  <Leaders players={box.players} nameOf={nameOf} />
                  {tracksOpp ? (
                    <>
                      <Text style={[styles.leadersHead, styles.leadersHeadOpp]}>{opponentName.toUpperCase()}</Text>
                      <Leaders players={box.oppPlayers.filter((p) => p.playerId !== UNKNOWN)} nameOf={oppNameOf} opponent />
                    </>
                  ) : null}
                </>
              ) : null}

              {tab === 'plays' ? (
                <View style={styles.plays}>
                  {box.plays.length === 0 ? <Text style={styles.muted}>No plays yet.</Text> : null}
                  {box.plays.map((pl, i) => (
                    <Reveal key={pl.clientId} index={Math.min(i, 12)}>
                      <PlayRow play={pl} nameOf={nameOf} oppNameOf={oppNameOf} me={myRosterId} />
                    </Reveal>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function BoxTable({
  box,
  totals,
  people,
  onCourt,
  me,
  opponent = false,
}: {
  box: PlayerBox[];
  totals: TeamBox;
  people: Map<number, Person>;
  onCourt: number[];
  me: number | null;
  opponent?: boolean;
}) {
  const totalRow: PlayerBox = { ...totals, playerId: -1, min: 0, plusMinus: 0 };
  return (
    <Card padded={false} style={styles.table}>
      <View style={styles.tableInner}>
        {/* Names stay put while the numbers scroll sideways */}
        <View style={styles.nameCol}>
          <Text style={[styles.th, styles.nameCell]}>PLAYER</Text>
          {box.map((p) => {
            const person = people.get(p.playerId);
            const mine = p.playerId === me;
            return (
              <View key={p.playerId} style={[styles.nameCell, styles.row, mine && styles.mine]}>
                {onCourt.includes(p.playerId) ? <View style={styles.courtDot} /> : null}
                <Text style={[styles.jersey, opponent && styles.jerseyOpp]}>{person?.jersey ?? (opponent ? p.playerId : '')}</Text>
                <Text style={[styles.pname, mine && styles.mineText]} numberOfLines={1}>
                  {person?.name ?? (opponent ? `Player #${p.playerId}` : 'Player')}
                  {mine ? ' (you)' : ''}
                </Text>
              </View>
            );
          })}
          <View style={[styles.nameCell, styles.row, styles.totalRow]}>
            <Text style={styles.totalLabel}>TEAM</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={styles.headRow}>
              {COLUMNS.map((c) => (
                <Text key={c.key} style={[styles.th, { width: c.width }]}>
                  {c.label}
                </Text>
              ))}
            </View>
            {box.map((p) => (
              <View key={p.playerId} style={[styles.dataRow, p.playerId === me && styles.mine]}>
                {COLUMNS.map((c) => (
                  <Text key={c.key} style={[styles.td, { width: c.width }, c.key === 'pts' && (opponent ? styles.ptsOpp : styles.pts)]}>
                    {/* Unattributed opponent plays have no minutes or plus/minus of their own. */}
                    {p.playerId === UNKNOWN && (c.key === 'min' || c.key === 'pm' || c.key === 'ts') ? '—' : c.value(p)}
                  </Text>
                ))}
              </View>
            ))}
            <View style={[styles.dataRow, styles.totalRow]}>
              {COLUMNS.map((c) => (
                <Text key={c.key} style={[styles.td, styles.totalTd, { width: c.width }]}>
                  {c.key === 'min' || c.key === 'pm' ? '' : c.value(totalRow)}
                </Text>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    </Card>
  );
}

function Leaders({ players, nameOf, opponent = false }: { players: PlayerBox[]; nameOf: (id: number | null) => string; opponent?: boolean }) {
  const cats: { label: string; icon: IconName; value: (p: PlayerBox) => number }[] = [
    { label: 'POINTS', icon: 'flame', value: (p) => p.pts },
    { label: 'REBOUNDS', icon: 'arrow-down-circle', value: (p) => p.oreb + p.dreb },
    { label: 'ASSISTS', icon: 'git-network', value: (p) => p.ast },
    { label: 'STEALS', icon: 'hand-left', value: (p) => p.stl },
    { label: 'BLOCKS', icon: 'hand-right', value: (p) => p.blk },
    { label: 'PLUS/MINUS', icon: 'trending-up', value: (p) => p.plusMinus },
  ];
  return (
    <View style={styles.leaders}>
      {cats.map((c, i) => {
        const top = [...players].sort((a, b) => c.value(b) - c.value(a))[0];
        const v = top ? c.value(top) : 0;
        return (
          <Reveal key={c.label} index={i} style={styles.leaderWrap}>
            <Card style={styles.leader}>
              <View style={styles.leaderTop}>
                <Ionicons name={c.icon} size={16} color={opponent ? palette.info : palette.accent} />
                <Text style={styles.leaderLabel}>{c.label}</Text>
              </View>
              <Text style={styles.leaderValue}>{top && v !== 0 ? (c.label === 'PLUS/MINUS' && v > 0 ? `+${v}` : v) : '—'}</Text>
              <Text style={styles.leaderName} numberOfLines={1}>
                {top && v !== 0 ? nameOf(top.playerId) : 'Nobody yet'}
              </Text>
            </Card>
          </Reveal>
        );
      })}
    </View>
  );
}

// NBA-style team comparison: each stat side by side with a bar showing who had more.
function TeamCompare({
  us,
  opp,
  usScore,
  oppScore,
  teamName,
  opponentName,
  detailed,
}: {
  us: TeamBox;
  opp: TeamBox;
  usScore: number;
  oppScore: number;
  teamName: string;
  opponentName: string;
  detailed: boolean;
}) {
  const pctNum = (m: number, a: number) => (a === 0 ? 0 : (m / a) * 100);
  const rows: { label: string; a: string; b: string; av: number; bv: number; lowerIsBetter?: boolean }[] = [
    { label: 'Points', a: String(usScore), b: String(oppScore), av: usScore, bv: oppScore },
  ];
  if (detailed) {
    rows.push(
      { label: 'Field goals', a: `${us.fgm}-${us.fga}`, b: `${opp.fgm}-${opp.fga}`, av: us.fgm, bv: opp.fgm },
      { label: 'Field goal %', a: pct(us.fgm, us.fga), b: pct(opp.fgm, opp.fga), av: pctNum(us.fgm, us.fga), bv: pctNum(opp.fgm, opp.fga) },
      { label: '3-pointers', a: `${us.tpm}-${us.tpa}`, b: `${opp.tpm}-${opp.tpa}`, av: us.tpm, bv: opp.tpm },
      { label: '3-point %', a: pct(us.tpm, us.tpa), b: pct(opp.tpm, opp.tpa), av: pctNum(us.tpm, us.tpa), bv: pctNum(opp.tpm, opp.tpa) },
      { label: 'Free throws', a: `${us.ftm}-${us.fta}`, b: `${opp.ftm}-${opp.fta}`, av: us.ftm, bv: opp.ftm },
      { label: 'Free throw %', a: pct(us.ftm, us.fta), b: pct(opp.ftm, opp.fta), av: pctNum(us.ftm, us.fta), bv: pctNum(opp.ftm, opp.fta) },
      { label: 'Rebounds', a: String(us.oreb + us.dreb), b: String(opp.oreb + opp.dreb), av: us.oreb + us.dreb, bv: opp.oreb + opp.dreb },
      { label: 'Offensive rebounds', a: String(us.oreb), b: String(opp.oreb), av: us.oreb, bv: opp.oreb },
      { label: 'Defensive rebounds', a: String(us.dreb), b: String(opp.dreb), av: us.dreb, bv: opp.dreb },
      { label: 'Assists', a: String(us.ast), b: String(opp.ast), av: us.ast, bv: opp.ast },
      { label: 'Steals', a: String(us.stl), b: String(opp.stl), av: us.stl, bv: opp.stl },
      { label: 'Blocks', a: String(us.blk), b: String(opp.blk), av: us.blk, bv: opp.blk },
      { label: 'Turnovers', a: String(us.tov), b: String(opp.tov), av: us.tov, bv: opp.tov, lowerIsBetter: true },
      { label: 'Fouls', a: String(us.pf), b: String(opp.pf), av: us.pf, bv: opp.pf, lowerIsBetter: true },
    );
  }
  return (
    <Card style={styles.compare}>
      <View style={styles.compareHead}>
        <Text style={[styles.compareTeam, styles.compareUsText]} numberOfLines={1}>
          {teamName}
        </Text>
        <Text style={[styles.compareTeam, styles.compareRight, styles.compareOppText]} numberOfLines={1}>
          {opponentName}
        </Text>
      </View>
      {rows.map((r, i) => {
        const total = r.av + r.bv;
        const share = total === 0 ? 0.5 : r.av / total;
        const usBetter = r.lowerIsBetter ? r.av < r.bv : r.av > r.bv;
        const oppBetter = r.lowerIsBetter ? r.bv < r.av : r.bv > r.av;
        return (
          <Reveal key={r.label} index={Math.min(i, 10)} style={styles.compareRow}>
            <View style={styles.compareLine}>
              <Text style={[styles.compareValue, usBetter && styles.compareWin]}>{r.a}</Text>
              <Text style={styles.compareLabel}>{r.label}</Text>
              <Text style={[styles.compareValue, styles.compareRight, oppBetter && styles.compareWinOpp]}>{r.b}</Text>
            </View>
            <View style={styles.compareBar}>
              <View style={[styles.compareUs, { flex: Math.max(share, 0.02) }]} />
              <View style={[styles.compareOpp, { flex: Math.max(1 - share, 0.02) }]} />
            </View>
          </Reveal>
        );
      })}
      {!detailed ? <Text style={styles.muted}>Only {opponentName}’s score was recorded, so there is nothing to compare beyond points.</Text> : null}
    </Card>
  );
}

function PlayRow({
  play,
  nameOf,
  oppNameOf,
  me,
}: {
  play: PlayLine;
  nameOf: (id: number | null) => string;
  oppNameOf: (jersey: number | null) => string;
  me: number | null;
}) {
  const ours = play.team === 'US';
  const scoring = play.points > 0;
  const who = ours ? nameOf : oppNameOf;
  let text: string;
  if (play.type === 'SUB') {
    text = play.otherPlayerId !== null ? `${who(play.playerId)} in for ${who(play.otherPlayerId)}` : `${who(play.playerId)} checks in`;
  } else {
    text = `${who(play.playerId)} ${PLAY_TEXT[play.type] ?? play.type}`;
    if (play.assistId !== null) text += ` (assist ${who(play.assistId)})`;
  }
  const involvesMe = ours && me !== null && (play.playerId === me || play.assistId === me || play.otherPlayerId === me);

  return (
    <View style={[styles.play, involvesMe && styles.mine]}>
      <Text style={styles.playTime}>
        Q{play.period} {clock(play.clockSeconds)}
      </Text>
      <Ionicons
        name={PLAY_ICON[play.type] ?? 'ellipse'}
        size={16}
        color={scoring ? (ours ? palette.success : palette.info) : play.type === 'SUB' ? palette.violet : palette.faint}
      />
      <Text style={[styles.playText, scoring && ours && styles.playStrong]} numberOfLines={2}>
        {text}
      </Text>
      {scoring ? (
        <Text style={styles.playScore}>
          {play.usScore}–{play.oppScore}
        </Text>
      ) : null}
    </View>
  );
}

const ROW_H = 40;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 340 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  topTitle: { flex: 1, color: palette.muted, fontSize: 13, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  topSpacer: { width: 44 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  muted: { color: palette.muted, fontSize: 14, textAlign: 'center' },

  board: { borderRadius: 26, padding: 18, gap: 14, borderWidth: 1, borderColor: 'rgba(255,107,26,0.25)' },
  boardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveText: { color: palette.error, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  when: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  scoreRow: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center', gap: 6 },
  team: { color: palette.text, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  scoreMid: { alignItems: 'center', paddingHorizontal: 4 },
  score: { color: palette.text, fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  dash: { color: palette.faint, fontWeight: '700' },
  clock: { color: palette.accent, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  quarters: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 14, padding: 10, gap: 4 },
  qRow: { flexDirection: 'row', alignItems: 'center' },
  qCell: { flex: 1, color: palette.text, fontSize: 13, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
  qHead: { color: palette.muted, fontSize: 11, fontWeight: '800' },
  qName: { flex: 2.4, textAlign: 'left', color: palette.muted, fontSize: 12 },
  refresh: { color: palette.faint, fontSize: 11, textAlign: 'center' },

  table: { overflow: 'hidden' },
  tableInner: { flexDirection: 'row' },
  nameCol: { width: 150, borderRightWidth: 1, borderRightColor: palette.border },
  headRow: { flexDirection: 'row', height: ROW_H, alignItems: 'center' },
  th: { color: palette.muted, fontSize: 11, fontWeight: '800', textAlign: 'center', letterSpacing: 0.5, height: ROW_H, textAlignVertical: 'center', lineHeight: ROW_H },
  nameCell: { height: ROW_H, paddingHorizontal: 10, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: palette.border },
  dataRow: { flexDirection: 'row', height: ROW_H, alignItems: 'center', borderTopWidth: 1, borderTopColor: palette.border },
  td: { color: palette.text, fontSize: 13, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  pts: { color: palette.accent, fontWeight: '900' },
  jersey: { color: palette.accent, fontSize: 13, fontWeight: '900', minWidth: 20 },
  pname: { color: palette.text, fontSize: 13, fontWeight: '700', flex: 1 },
  courtDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.success },
  mine: { backgroundColor: palette.accentSoft },
  mineText: { color: palette.accent },
  totalRow: { backgroundColor: palette.raised },
  totalLabel: { color: palette.muted, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  totalTd: { fontWeight: '900' },

  rings: { flexDirection: 'row', gap: 4, paddingVertical: 16 },

  leaders: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  leadersHead: { color: palette.accent, fontSize: 12, fontWeight: '900', letterSpacing: 1.4, marginTop: 4 },
  leadersHeadOpp: { color: palette.info },
  jerseyOpp: { color: palette.info },
  ptsOpp: { color: palette.info, fontWeight: '900' },
  compare: { gap: 12 },
  compareHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  compareTeam: { flex: 1, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  compareUsText: { color: palette.accent },
  compareOppText: { color: palette.info },
  compareRight: { textAlign: 'right' },
  compareRow: { gap: 6 },
  compareLine: { flexDirection: 'row', alignItems: 'center' },
  compareValue: { width: 70, color: palette.muted, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  compareWin: { color: palette.accent, fontWeight: '900' },
  compareWinOpp: { color: palette.info, fontWeight: '900' },
  compareLabel: { flex: 1, color: palette.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  compareBar: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2 },
  compareUs: { backgroundColor: palette.accent, borderRadius: 3 },
  compareOpp: { backgroundColor: palette.info, borderRadius: 3 },
  leaderWrap: { width: '48%', flexGrow: 1 },
  leader: { gap: 4 },
  leaderTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  leaderValue: { color: palette.text, fontSize: 30, fontWeight: '900' },
  leaderName: { color: palette.text, fontSize: 13, fontWeight: '700' },

  plays: { gap: 6 },
  play: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.surface, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  playTime: { color: palette.faint, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'], width: 58 },
  playText: { flex: 1, color: palette.muted, fontSize: 13, lineHeight: 18 },
  playStrong: { color: palette.text, fontWeight: '700' },
  playScore: { color: palette.text, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] },
});
