import { StyleSheet, Text, View } from 'react-native';

import { Card, Ionicons } from '@/components/kit';
import { palette } from '@/constants/palette';
import { formatDay } from '@/features/fixtures';
import { minutes } from '@/features/game/boxscore';
import { outcome, rebounds, type GameLine } from '@/features/season';

// One game in a player's game log: result, opponent and their line. Tapping opens the full box score.
export function GameLogRow({ game, onPress }: { game: GameLine; onPress?: () => void }) {
  const o = outcome(game.teamScore, game.opponentScore);
  const color = o === 'W' ? palette.success : o === 'L' ? palette.error : palette.muted;
  return (
    <Card style={styles.row} onPress={onPress}>
      <View style={[styles.result, o === 'W' ? styles.win : o === 'L' ? styles.loss : styles.draw]}>
        <Text style={[styles.letter, { color }]}>{o}</Text>
        <Text style={styles.score}>
          {game.teamScore}–{game.opponentScore}
        </Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.opponent} numberOfLines={1}>
          vs {game.opponent}
        </Text>
        <Text style={styles.date}>
          {formatDay(new Date(game.startsAt))} · {minutes(game.min)} min
        </Text>
        <View style={styles.line}>
          <Stat value={game.pts} label="PTS" strong />
          <Stat value={rebounds(game)} label="REB" />
          <Stat value={game.ast} label="AST" />
          <Text style={styles.shots}>
            {game.fgm}/{game.fga} FG
          </Text>
        </View>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={palette.faint} /> : null}
    </Card>
  );
}

function Stat({ value, label, strong }: { value: number; label: string; strong?: boolean }) {
  return (
    <Text style={styles.stat}>
      <Text style={[styles.statValue, strong && styles.strong]}>{value}</Text> {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  result: { width: 58, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  win: { backgroundColor: palette.successSoft },
  loss: { backgroundColor: palette.errorSoft },
  draw: { backgroundColor: palette.raised },
  letter: { fontSize: 18, fontWeight: '900' },
  score: { color: palette.muted, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  text: { flex: 1, gap: 3 },
  opponent: { color: palette.text, fontSize: 16, fontWeight: '800' },
  date: { color: palette.faint, fontSize: 12, fontWeight: '600' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  stat: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  statValue: { color: palette.text, fontSize: 15, fontWeight: '900' },
  strong: { color: palette.accent },
  shots: { color: palette.faint, fontSize: 12, fontWeight: '700' },
});
