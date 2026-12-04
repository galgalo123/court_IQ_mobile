import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { GrowingBars } from '@/components/bars';
import { Ring, Sparkline } from '@/components/charts';
import { GameLogRow } from '@/components/game-log-row';
import { InsightsList } from '@/components/insights-card';
import { Card, EmptyState, ErrorText, HeroCard, Reveal, Screen, SectionTitle, Segmented, StatTile } from '@/components/kit';
import { palette } from '@/constants/palette';
import { trueShooting } from '@/features/game/boxscore';
import {
  avg,
  avgMinutes,
  rebounds,
  seasonHigh,
  shortName,
  signed,
  STAT_LABEL,
  statOf,
  type PlayerSeason,
  type SeasonSummary,
  type StatKey,
} from '@/features/season';
import { openGame } from '@/lib/navigation';
import { useSeason } from '@/lib/use-season';

const CHART_GAMES = 8;

// A player's own season, built from every game the team recorded live.
export default function PlayerPerformance() {
  const { summary, error } = useSeason();

  if (!summary) {
    return (
      <Screen kicker="STATS" title="Your season">
        <ErrorText>{error}</ErrorText>
        {!error ? <ActivityIndicator color={palette.accent} /> : null}
      </Screen>
    );
  }

  if (!summary.me) {
    const noGames = summary.games.length === 0;
    return (
      <Screen kicker="STATS" title="Your season">
        <ErrorText>{error}</ErrorText>
        <EmptyState
          icon="stats-chart"
          title={noGames ? 'No games recorded yet' : 'No minutes yet'}
          body={
            noGames
              ? 'Your numbers fill in here automatically after your team records a game live.'
              : 'Once you get on court in a recorded game, your averages show up here. If you have played, ask your manager to check your phone number on the roster.'
          }
        />
      </Screen>
    );
  }

  return <MySeason me={summary.me} summary={summary} teamGames={summary.games.length} error={error} />;
}

function MySeason({ me, summary, teamGames, error }: { me: PlayerSeason; summary: SeasonSummary; teamGames: number; error: string }) {
  const [stat, setStat] = useState<StatKey>('pts');
  const t = me.totals;
  const gp = me.gp;

  // How the last three games compare with the season, once there are enough games to say.
  const recent = me.games.slice(-3);
  const trend = gp >= 4 ? recent.reduce((s, g) => s + g.pts, 0) / recent.length - t.pts / gp : null;

  const chart = me.games.slice(-CHART_GAMES);
  const highs = (['pts', 'reb', 'ast'] as StatKey[])
    .map((k) => ({ key: k, game: seasonHigh(me, k) }))
    .filter((h) => h.game !== null);

  return (
    <Screen kicker={`STATS · ${gp} OF ${teamGames} GAMES`} title="Your season">
      <ErrorText>{error}</ErrorText>

      <Reveal index={0}>
        <HeroCard>
          <Text style={styles.heroLabel}>POINTS PER GAME</Text>
          <View style={styles.heroRow}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroValue}>{avg(t.pts, gp)}</Text>
              {trend !== null ? (
                <View style={[styles.trendPill, trend < 0 && styles.trendDown]}>
                  <Text style={[styles.trendText, trend < 0 && styles.trendTextDown]}>
                    {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(1)} last 3
                  </Text>
                </View>
              ) : null}
            </View>
            <Sparkline values={me.games.slice(-CHART_GAMES).map((g) => g.pts)} width={120} height={56} />
          </View>
          <View style={styles.row}>
            <Mini label="REB" value={avg(rebounds(t), gp)} />
            <Mini label="AST" value={avg(t.ast, gp)} />
            <Mini label="MIN" value={avgMinutes(t.min, gp)} />
          </View>
        </HeroCard>
      </Reveal>

      <Reveal index={1}>
        <SectionTitle title={chart.length < me.games.length ? `Last ${chart.length} games` : 'Game by game'} />
      </Reveal>
      <Reveal index={2}>
        <Card style={styles.chartCard}>
          <Segmented
            value={stat}
            onChange={setStat}
            options={(['pts', 'reb', 'ast'] as StatKey[]).map((k) => ({ value: k, label: STAT_LABEL[k] }))}
          />
          <GrowingBars
            key={stat}
            values={chart.map((g) => statOf(g, stat))}
            labels={chart.map((g) => shortName(g.opponent))}
          />
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionTitle title="Insights and drills" />
      </Reveal>
      <Reveal index={3}>
        <InsightsList ps={me} summary={summary} />
      </Reveal>

      <Reveal index={3}>
        <SectionTitle title="Shooting" />
      </Reveal>
      <Reveal index={4}>
        <Card style={styles.rings}>
          <Ring label="Field goals" made={t.fgm} attempts={t.fga} />
          <Ring label="3-pointers" made={t.tpm} attempts={t.tpa} delay={120} color={palette.violet} />
          <Ring label="Free throws" made={t.ftm} attempts={t.fta} delay={240} color={palette.success} />
        </Card>
      </Reveal>

      <Reveal index={5} style={styles.row}>
        <StatTile label="TRUE SHOOTING" value={trueShooting(t)} />
        <StatTile label="PLUS/MINUS" value={signed(t.plusMinus / gp)} tone={t.plusMinus >= 0 ? 'success' : 'error'} sub="per game" />
      </Reveal>
      <Reveal index={6} style={styles.row}>
        <StatTile label="STEALS" value={avg(t.stl, gp)} />
        <StatTile label="BLOCKS" value={avg(t.blk, gp)} />
        <StatTile label="TURNOVERS" value={avg(t.tov, gp)} />
      </Reveal>

      {highs.length > 0 ? (
        <>
          <Reveal index={7}>
            <SectionTitle title="Season highs" />
          </Reveal>
          <Reveal index={8} style={styles.row}>
            {highs.map((h) => (
              <StatTile
                key={h.key}
                label={STAT_LABEL[h.key].toUpperCase()}
                value={String(statOf(h.game!, h.key))}
                sub={`vs ${shortName(h.game!.opponent)}`}
                tone="accent"
              />
            ))}
          </Reveal>
        </>
      ) : null}

      <Reveal index={9}>
        <SectionTitle title="Game log" />
      </Reveal>
      {[...me.games].reverse().map((g, i) => (
        <Reveal key={g.fixtureId} index={10 + i}>
          <GameLogRow game={g} onPress={() => openGame(g.fixtureId)} />
        </Reveal>
      ))}
    </Screen>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  heroLabel: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  heroLeft: { gap: 6 },
  rings: { flexDirection: 'row', gap: 6, paddingVertical: 18 },
  heroValue: { color: palette.text, fontSize: 64, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  trendPill: { alignSelf: 'flex-start', backgroundColor: palette.successSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  trendDown: { backgroundColor: palette.errorSoft },
  trendText: { color: palette.success, fontSize: 13, fontWeight: '800' },
  trendTextDown: { color: palette.error },
  mini: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 16, padding: 12, alignItems: 'center' },
  miniValue: { color: palette.text, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  miniLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  chartCard: { gap: 16 },
});
