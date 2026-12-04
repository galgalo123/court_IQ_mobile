import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MarginBars } from '@/components/bars';
import { Ring } from '@/components/charts';
import { CoachNotes } from '@/components/coach-notes';
import { GameLogRow } from '@/components/game-log-row';
import { InsightsList } from '@/components/insights-card';
import {
  Avatar,
  Card,
  EmptyState,
  ErrorText,
  HeroCard,
  IconBubble,
  IconButton,
  Ionicons,
  PressableScale,
  Reveal,
  Screen,
  SectionTitle,
  StatTile,
  type IconName,
} from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { pct } from '@/features/game/boxscore';
import {
  avg,
  avgMinutes,
  awards,
  leader,
  outcome,
  pctValue,
  rebounds,
  shortName,
  signed,
  STAT_LABEL,
  type PlayerSeason,
  type SeasonSummary,
  type StatKey,
} from '@/features/season';
import { openGame } from '@/lib/navigation';
import { useSeason } from '@/lib/use-season';

const CHART_GAMES = 10;
const OUTCOME_COLOR = { W: palette.success, L: palette.error, D: palette.muted };
const ROW_H = 42;

type Column = { key: string; label: string; width: number; sort: (p: PlayerSeason) => number; show: (p: PlayerSeason) => string };

const per = (p: PlayerSeason, n: number) => n / p.gp;
const COLUMNS: Column[] = [
  { key: 'gp', label: 'GP', width: 40, sort: (p) => p.gp, show: (p) => String(p.gp) },
  { key: 'min', label: 'MIN', width: 54, sort: (p) => per(p, p.totals.min), show: (p) => avgMinutes(p.totals.min, p.gp) },
  { key: 'pts', label: 'PTS', width: 48, sort: (p) => per(p, p.totals.pts), show: (p) => avg(p.totals.pts, p.gp) },
  { key: 'reb', label: 'REB', width: 48, sort: (p) => per(p, rebounds(p.totals)), show: (p) => avg(rebounds(p.totals), p.gp) },
  { key: 'ast', label: 'AST', width: 48, sort: (p) => per(p, p.totals.ast), show: (p) => avg(p.totals.ast, p.gp) },
  { key: 'stl', label: 'STL', width: 46, sort: (p) => per(p, p.totals.stl), show: (p) => avg(p.totals.stl, p.gp) },
  { key: 'blk', label: 'BLK', width: 46, sort: (p) => per(p, p.totals.blk), show: (p) => avg(p.totals.blk, p.gp) },
  { key: 'tov', label: 'TO', width: 44, sort: (p) => per(p, p.totals.tov), show: (p) => avg(p.totals.tov, p.gp) },
  { key: 'fg', label: 'FG%', width: 50, sort: (p) => pctValue(p.totals.fgm, p.totals.fga), show: (p) => pct(p.totals.fgm, p.totals.fga) },
  { key: 'tp', label: '3P%', width: 50, sort: (p) => pctValue(p.totals.tpm, p.totals.tpa), show: (p) => pct(p.totals.tpm, p.totals.tpa) },
  { key: 'ft', label: 'FT%', width: 50, sort: (p) => pctValue(p.totals.ftm, p.totals.fta), show: (p) => pct(p.totals.ftm, p.totals.fta) },
  { key: 'pm', label: '+/-', width: 50, sort: (p) => per(p, p.totals.plusMinus), show: (p) => signed(p.totals.plusMinus / p.gp) },
];

const LEADERS: { key: StatKey; icon: IconName }[] = [
  { key: 'pts', icon: 'flame' },
  { key: 'reb', icon: 'arrow-down-circle' },
  { key: 'ast', icon: 'git-network' },
  { key: 'stl', icon: 'hand-left' },
  { key: 'blk', icon: 'hand-right' },
];

// The team's season for staff and players: record, scoring margins, team shooting, leaders and every
// player's averages. Tap a player to see their game log.
export function TeamSeasonScreen({ kicker, right }: { kicker: string; right?: ReactNode }) {
  const { summary, error } = useSeason();
  return (
    <Screen kicker={kicker} title="Season stats" right={right}>
      <ErrorText>{error}</ErrorText>
      {!summary && !error ? <ActivityIndicator color={palette.accent} /> : null}
      {summary && summary.games.length === 0 ? (
        <EmptyState
          icon="analytics"
          title="No recorded games yet"
          body="Season stats build up automatically from every game the manager records live."
        />
      ) : null}
      {summary && summary.games.length > 0 ? <TeamSeason summary={summary} /> : null}
    </Screen>
  );
}

function TeamSeason({ summary }: { summary: SeasonSummary }) {
  const [sortKey, setSortKey] = useState('pts');
  const [open, setOpen] = useState<PlayerSeason | null>(null);
  const n = summary.games.length;
  const t = summary.totals;
  const chart = summary.games.slice(-CHART_GAMES);
  const margin = (t.pts - summary.oppPoints) / n;
  const column = COLUMNS.find((c) => c.key === sortKey) ?? COLUMNS[2];
  const sorted = [...summary.players].sort((a, b) => column.sort(b) - column.sort(a));
  const me = summary.me?.player.id ?? null;

  return (
    <>
      <Reveal index={0}>
        <HeroCard>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>{summary.draws > 0 ? 'RECORD · W–L–D' : 'RECORD'}</Text>
              <Text style={styles.heroValue}>
                {summary.wins}–{summary.losses}
              </Text>
            </View>
            <View style={styles.streak}>
              {summary.games.slice(-5).map((g) => {
                const o = outcome(g.us, g.opp);
                return (
                  <View key={g.fixtureId} style={[styles.dot, { backgroundColor: OUTCOME_COLOR[o] }]}>
                    <Text style={styles.dotText}>{o}</Text>
                  </View>
                );
              })}
            </View>
          </View>
          <View style={styles.row}>
            <Mini label="PPG" value={avg(t.pts, n)} />
            <Mini label="OPP PPG" value={avg(summary.oppPoints, n)} />
            <Mini label="MARGIN" value={signed(margin)} tone={margin >= 0 ? palette.success : palette.error} />
          </View>
        </HeroCard>
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title="Players" />
      </Reveal>
      <Reveal index={1}>
        <PlayerGrid players={summary.players} onOpen={setOpen} />
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title="Season awards" />
      </Reveal>
      <Reveal index={1}>
        <Awards summary={summary} onOpen={setOpen} />
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title={n > CHART_GAMES ? `Margins · last ${CHART_GAMES}` : 'Game by game'} />
      </Reveal>
      <Reveal index={2}>
        <Card>
          <MarginBars margins={chart.map((g) => g.us - g.opp)} labels={chart.map((g) => shortName(g.opponent))} />
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionTitle title="Team shooting" />
      </Reveal>
      <Reveal index={4}>
        <Card style={styles.ringsCard}>
          <View style={styles.rings}>
            <Ring label="Field goals" made={t.fgm} attempts={t.fga} size={84} />
            <Ring label="3-pointers" made={t.tpm} attempts={t.tpa} size={84} delay={120} color={palette.violet} />
            <Ring label="Free throws" made={t.ftm} attempts={t.fta} size={84} delay={240} color={palette.success} />
          </View>
          <Text style={styles.ringsNote}>
            A game: {avg(t.fgm, n)}/{avg(t.fga, n)} FG · {avg(t.tpm, n)}/{avg(t.tpa, n)} 3PT · {avg(t.ftm, n)}/{avg(t.fta, n)} FT
          </Text>
        </Card>
      </Reveal>
      {summary.oppTrackedGames > 0 ? (
        <Reveal index={5}>
          <Card style={styles.meters}>
            <Text style={styles.oppHead}>OPPONENTS AGAINST US · {summary.oppTrackedGames} GAME{summary.oppTrackedGames === 1 ? '' : 'S'}</Text>
            <View style={styles.rings}>
              <Ring label="Their FG" made={summary.oppTotals.fgm} attempts={summary.oppTotals.fga} size={76} color={palette.info} />
              <Ring label="Their 3PT" made={summary.oppTotals.tpm} attempts={summary.oppTotals.tpa} size={76} delay={120} color={palette.info} />
              <Ring label="Their FT" made={summary.oppTotals.ftm} attempts={summary.oppTotals.fta} size={76} delay={240} color={palette.info} />
            </View>
            <Text style={styles.oppNote}>
              They averaged {avg(rebounds(summary.oppTotals), summary.oppTrackedGames)} rebounds and {avg(summary.oppTotals.tov, summary.oppTrackedGames)} turnovers.
            </Text>
          </Card>
        </Reveal>
      ) : null}
      <Reveal index={5} style={styles.row}>
        <StatTile label="REB" value={avg(rebounds(t), n)} sub={`${avg(t.oreb, n)} off`} />
        <StatTile label="AST" value={avg(t.ast, n)} />
        <StatTile label="TO" value={avg(t.tov, n)} />
        <StatTile label="STL" value={avg(t.stl, n)} />
      </Reveal>

      <Reveal index={6}>
        <SectionTitle title="Leaders" />
      </Reveal>
      <Reveal index={7} style={styles.leaders}>
        {LEADERS.map(({ key, icon }) => {
          const best = leader(summary, key);
          return (
            <View key={key} style={styles.leaderWrap}>
              <Card style={styles.leader} onPress={best ? () => setOpen(best.ps) : undefined}>
                <View style={styles.leaderTop}>
                  <Ionicons name={icon} size={14} color={palette.accent} />
                  <Text style={styles.leaderLabel}>{STAT_LABEL[key].toUpperCase()}</Text>
                </View>
                <Text style={styles.leaderValue}>{best ? best.value.toFixed(1) : '—'}</Text>
                <Text style={styles.leaderName} numberOfLines={1}>
                  {best ? best.ps.player.name : 'No one yet'}
                </Text>
              </Card>
            </View>
          );
        })}
      </Reveal>

      <Reveal index={8}>
        <SectionTitle title="Player averages" />
        <Text style={styles.hint}>Tap a column to sort, or a player to see their games.</Text>
      </Reveal>
      <Reveal index={9}>
        <Card padded={false} style={styles.table}>
          <View style={styles.tableInner}>
            <View style={styles.nameCol}>
              <Text style={[styles.th, styles.nameHead]}>PLAYER</Text>
              {sorted.map((p) => (
                <PressableScale key={p.player.id} haptic="select" scaleTo={0.98} onPress={() => setOpen(p)} style={[styles.nameCell, p.player.id === me && styles.mine]}>
                  <Text style={styles.jersey}>{p.player.jersey ?? ''}</Text>
                  <Text style={[styles.pname, p.player.id === me && styles.mineText]} numberOfLines={1}>
                    {p.player.name}
                  </Text>
                </PressableScale>
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                <View style={styles.headRow}>
                  {COLUMNS.map((c) => (
                    <PressableScale key={c.key} haptic="select" scaleTo={0.94} onPress={() => setSortKey(c.key)} style={{ width: c.width }}>
                      <Text style={[styles.th, c.key === sortKey && styles.thOn]}>
                        {c.label}
                        {c.key === sortKey ? ' ▾' : ''}
                      </Text>
                    </PressableScale>
                  ))}
                </View>
                {sorted.map((p) => (
                  <PressableScale key={p.player.id} haptic="none" scaleTo={1} onPress={() => setOpen(p)} style={[styles.dataRow, p.player.id === me && styles.mine]}>
                    {COLUMNS.map((c) => (
                      <Text key={c.key} style={[styles.td, { width: c.width }, c.key === sortKey && styles.tdOn]}>
                        {c.show(p)}
                      </Text>
                    ))}
                  </PressableScale>
                ))}
              </View>
            </ScrollView>
          </View>
        </Card>
      </Reveal>

      <PlayerSheet player={open} summary={summary} onClose={() => setOpen(null)} />
    </>
  );
}

// One player's season: averages and every game they played.
function PlayerSheet({ player, summary, onClose }: { player: PlayerSeason | null; summary: SeasonSummary; onClose: () => void }) {
  const photos = usePhotos();
  const { user } = useAuth();
  const staff = user?.role === 'Manager' || user?.role === 'Coach';
  return (
    <Modal visible={!!player} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        {player ? (
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <View style={styles.sheetHead}>
              <Avatar name={player.player.name} size={52} ring uri={photos.roster(player.player.id)} />
              <View style={styles.flex}>
                <Text style={styles.sheetName} numberOfLines={1}>
                  {player.player.name}
                </Text>
                <Text style={styles.sheetMeta}>
                  {player.player.jersey !== null ? `#${player.player.jersey} · ` : ''}
                  {player.gp} game{player.gp === 1 ? '' : 's'} · {avgMinutes(player.totals.min, player.gp)} min
                </Text>
              </View>
              <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
            </View>
            <View style={styles.row}>
              <StatTile label="PTS" value={avg(player.totals.pts, player.gp)} tone="accent" />
              <StatTile label="REB" value={avg(rebounds(player.totals), player.gp)} />
              <StatTile label="AST" value={avg(player.totals.ast, player.gp)} />
            </View>
            <View style={styles.row}>
              <StatTile label="FG%" value={pct(player.totals.fgm, player.totals.fga)} sub={`${player.totals.fgm}/${player.totals.fga}`} />
              <StatTile label="3P%" value={pct(player.totals.tpm, player.totals.tpa)} sub={`${player.totals.tpm}/${player.totals.tpa}`} />
              <StatTile label="FT%" value={pct(player.totals.ftm, player.totals.fta)} sub={`${player.totals.ftm}/${player.totals.fta}`} />
            </View>
            <SectionTitle title="Insights and drills" />
            <InsightsList ps={player} summary={summary} />
            {staff ? (
              <>
                <SectionTitle title="Staff notes" />
                <CoachNotes rosterPlayerId={player.player.id} />
              </>
            ) : null}
            <SectionTitle title="Game log" />
            <Text style={styles.hint}>Tap a game for its box score, play-by-play and game film.</Text>
            {[...player.games].reverse().map((g) => (
              <GameLogRow
                key={g.fixtureId}
                game={g}
                onPress={() => {
                  onClose();
                  setTimeout(() => openGame(g.fixtureId), 300); // let the sheet close first
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  );
}

// Every player as a tappable card: photo, jersey, points a game.
function PlayerGrid({ players, onOpen }: { players: PlayerSeason[]; onOpen: (p: PlayerSeason) => void }) {
  const photos = usePhotos();
  return (
    <View style={styles.grid}>
      {players.map((p) => (
        <Card key={p.player.id} style={styles.gridCard} onPress={() => onOpen(p)}>
          <Avatar name={p.player.name} size={44} uri={photos.roster(p.player.id)} />
          <Text style={styles.gridName} numberOfLines={1}>
            {p.player.name.split(' ')[0]}
          </Text>
          <Text style={styles.gridMeta}>
            {p.player.jersey !== null ? `#${p.player.jersey} · ` : ''}
            {avg(p.totals.pts, p.gp)} PPG
          </Text>
        </Card>
      ))}
    </View>
  );
}

const AWARD_ICON: Record<string, IconName> = { mvp: 'trophy', scorer: 'flame', playmaker: 'git-network', glass: 'arrow-down-circle', defender: 'shield', sharpshooter: 'locate' };

function Awards({ summary, onOpen }: { summary: SeasonSummary; onOpen: (p: PlayerSeason) => void }) {
  const photos = usePhotos();
  const list = awards(summary);
  return (
    <View style={styles.awards}>
      {list.map((a) => (
        <Card key={a.id} style={styles.award} onPress={() => onOpen(a.ps)}>
          <IconBubble icon={AWARD_ICON[a.id] ?? 'star'} tone={a.id === 'mvp' ? 'accent' : 'violet'} size={40} />
          <View style={styles.flex}>
            <Text style={styles.awardTitle}>{a.title.toUpperCase()}</Text>
            <Text style={styles.awardName} numberOfLines={1}>
              {a.ps.player.name}
            </Text>
            <Text style={styles.awardValue}>
              {a.value} {a.detail}
            </Text>
          </View>
          <Avatar name={a.ps.player.name} size={40} uri={photos.roster(a.ps.player.id)} />
        </Card>
      ))}
    </View>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.mini}>
      <Text style={[styles.miniValue, tone ? { color: tone } : null]}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  heroLabel: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  heroValue: { color: palette.text, fontSize: 56, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  streak: { flexDirection: 'row', gap: 5, paddingBottom: 12 },
  dot: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  mini: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 16, padding: 12, alignItems: 'center' },
  miniValue: { color: palette.text, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  miniLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  meters: { gap: 14 },
  ringsCard: { gap: 12, paddingVertical: 18 },
  rings: { flexDirection: 'row', gap: 4 },
  ringsNote: { color: palette.muted, fontSize: 12, textAlign: 'center', fontVariant: ['tabular-nums'] },
  oppHead: { color: palette.info, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  oppNote: { color: palette.muted, fontSize: 13 },
  hint: { color: palette.faint, fontSize: 12, marginTop: -4 },

  leaders: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  leaderWrap: { width: '30%', flexGrow: 1 },
  leader: { gap: 4, padding: 12 },
  leaderTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderLabel: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  leaderValue: { color: palette.text, fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] },
  leaderName: { color: palette.muted, fontSize: 12, fontWeight: '700' },

  table: { overflow: 'hidden' },
  tableInner: { flexDirection: 'row' },
  nameCol: { width: 140, borderRightWidth: 1, borderRightColor: palette.border },
  headRow: { flexDirection: 'row', height: ROW_H, alignItems: 'center' },
  th: { color: palette.muted, fontSize: 11, fontWeight: '800', textAlign: 'center', letterSpacing: 0.5, lineHeight: ROW_H, height: ROW_H },
  thOn: { color: palette.accent },
  nameHead: { textAlign: 'left', paddingHorizontal: 10 },
  nameCell: { height: ROW_H, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: palette.border },
  dataRow: { flexDirection: 'row', height: ROW_H, alignItems: 'center', borderTopWidth: 1, borderTopColor: palette.border },
  td: { color: palette.text, fontSize: 13, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  tdOn: { color: palette.accent, fontWeight: '900' },
  jersey: { color: palette.accent, fontSize: 13, fontWeight: '900', minWidth: 20 },
  pname: { color: palette.text, fontSize: 13, fontWeight: '700', flex: 1 },
  mine: { backgroundColor: palette.accentSoft },
  mineText: { color: palette.accent },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridCard: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 4, padding: 10 },
  gridName: { color: palette.text, fontSize: 13, fontWeight: '800' },
  gridMeta: { color: palette.muted, fontSize: 11, fontWeight: '700' },
  awards: { gap: 8 },
  award: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  awardTitle: { color: palette.accent, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  awardName: { color: palette.text, fontSize: 15, fontWeight: '800' },
  awardValue: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  sheet: { flex: 1, backgroundColor: palette.background },
  sheetBody: { padding: 20, gap: 12, paddingBottom: 48 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  sheetName: { color: palette.text, fontSize: 22, fontWeight: '900' },
  sheetMeta: { color: palette.muted, fontSize: 13, fontWeight: '600' },
});
