import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CourtLines } from '@/components/court-art';
import { Card, GradientButton, HeroCard, IconBubble, Ionicons } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { formatDay } from '@/features/fixtures';
import { outcome, rebounds, type SeasonSummary } from '@/features/season';
import { openGame } from '@/lib/navigation';

// The most recent game recorded live: result, top scorer and, for a player, their own line.
// Tapping opens the full box score.
export function LastGameSpotlight({ summary, showMine = false }: { summary: SeasonSummary | null; showMine?: boolean }) {
  if (!summary || summary.games.length === 0) return null;
  const game = summary.games[summary.games.length - 1];
  const result = outcome(game.us, game.opp);

  let top: { name: string; pts: number } | null = null;
  for (const ps of summary.players) {
    const line = ps.games.find((g) => g.fixtureId === game.fixtureId);
    if (line && (!top || line.pts > top.pts)) top = { name: ps.player.name, pts: line.pts };
  }
  const mine = showMine ? summary.me?.games.find((g) => g.fixtureId === game.fixtureId) : undefined;

  return (
    <HeroCard colors={result === 'W' ? gradients.win : result === 'L' ? gradients.live : gradients.card} onPress={() => openGame(game.fixtureId)}>
      <CourtLines opacity={0.08} color="#fff" style={styles.court} />
      <View style={styles.top}>
        <Text style={styles.kicker}>LAST GAME · {formatDay(new Date(game.startsAt)).toUpperCase()}</Text>
        <View style={[styles.result, { backgroundColor: result === 'W' ? palette.success : result === 'L' ? palette.error : palette.muted }]}>
          <Text style={styles.resultText}>{result}</Text>
        </View>
      </View>
      <View style={styles.scoreRow}>
        <Text style={styles.score}>{game.us}</Text>
        <Text style={styles.dash}>–</Text>
        <Text style={[styles.score, styles.scoreOpp]}>{game.opp}</Text>
      </View>
      <Text style={styles.opponent} numberOfLines={1}>
        vs {game.opponent}
      </Text>

      {mine ? (
        <View style={styles.mine}>
          <Text style={styles.mineLabel}>YOUR GAME</Text>
          <View style={styles.mineRow}>
            <Bubble value={mine.pts} label="PTS" strong />
            <Bubble value={rebounds(mine)} label="REB" />
            <Bubble value={mine.ast} label="AST" />
            <Bubble value={`${mine.fgm}/${mine.fga}`} label="FG" />
          </View>
        </View>
      ) : top ? (
        <View style={styles.topScorer}>
          <Ionicons name="flame" size={16} color={palette.accent} />
          <Text style={styles.topText} numberOfLines={1}>
            Top scorer <Text style={styles.topName}>{top.name}</Text> · {top.pts} pts
          </Text>
        </View>
      ) : null}

      <View style={styles.cta}>
        <Text style={styles.ctaText}>Full box score</Text>
        <Ionicons name="arrow-forward" size={16} color={palette.text} />
      </View>
    </HeroCard>
  );
}

function Bubble({ value, label, strong }: { value: ReactNode; label: string; strong?: boolean }) {
  return (
    <View style={styles.bubble}>
      <Text style={[styles.bubbleValue, strong && styles.bubbleStrong]}>{value}</Text>
      <Text style={styles.bubbleLabel}>{label}</Text>
    </View>
  );
}

// A compact "nothing scheduled" row, so an empty schedule doesn't take over the home screen.
export function NoGamesCard({ body, canAdd = false }: { body: string; canAdd?: boolean }) {
  return (
    <Card style={styles.none}>
      <IconBubble icon="calendar-outline" tone="accent" />
      <View style={styles.noneText}>
        <Text style={styles.noneTitle}>No games scheduled</Text>
        <Text style={styles.noneBody}>{body}</Text>
      </View>
      {canAdd ? <GradientButton label="Add" icon="add" size="md" onPress={() => router.push('/games')} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  court: { top: -30, bottom: -30, right: -120, left: 120 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { color: palette.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  result: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  resultText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  score: { color: palette.text, fontSize: 54, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  scoreOpp: { color: 'rgba(245,246,250,0.6)' },
  dash: { color: palette.faint, fontSize: 34, fontWeight: '700' },
  opponent: { color: palette.text, fontSize: 17, fontWeight: '800', marginTop: -6 },
  mine: { gap: 8 },
  mineLabel: { color: palette.accent, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  mineRow: { flexDirection: 'row', gap: 8 },
  bubble: { flex: 1, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  bubbleValue: { color: palette.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  bubbleStrong: { color: palette.accent },
  bubbleLabel: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  topScorer: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  topText: { color: palette.muted, fontSize: 14, flex: 1 },
  topName: { color: palette.text, fontWeight: '800' },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  ctaText: { color: palette.text, fontSize: 14, fontWeight: '800' },
  none: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  noneText: { flex: 1, gap: 2 },
  noneTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  noneBody: { color: palette.muted, fontSize: 13 },
});
