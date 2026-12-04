import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card, Ionicons, PressableScale } from '@/components/kit';
import { palette } from '@/constants/palette';
import { insightsFor, type Insight } from '@/features/insights';
import type { PlayerSeason, SeasonSummary } from '@/features/season';

// Performance insights for one player: what to work on (with drills) and what they do well. Each card
// shows the number that triggered it. Tap a card to see the drills.
export function InsightsList({ ps, summary }: { ps: PlayerSeason; summary: SeasonSummary }) {
  const list = insightsFor(ps, summary);
  if (list.length === 0) {
    return (
      <Card>
        <Text style={styles.empty}>No clear patterns yet. Insights appear once there are a few games of data.</Text>
      </Card>
    );
  }
  return (
    <View style={styles.list}>
      {list.map((i) => (
        <InsightCard key={i.id} insight={i} />
      ))}
      <Text style={styles.footnote}>Based on this season’s recorded games. Rules, not guesses: each card says which number it comes from.</Text>
    </View>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const [open, setOpen] = useState(false);
  const work = insight.kind === 'work-on';
  return (
    <Card style={[styles.card, { borderColor: work ? palette.warning : palette.success }]}>
      <PressableScale haptic="tap" onPress={() => setOpen((o) => !o)} style={styles.head}>
        <Ionicons name={work ? 'barbell' : 'trophy'} size={22} color={work ? palette.warning : palette.success} />
        <View style={styles.flex}>
          <Text style={styles.title}>{insight.title}</Text>
          <Text style={styles.why}>{insight.why}</Text>
        </View>
        <Badge label={work ? 'WORK ON' : 'STRENGTH'} tone={work ? 'warning' : 'success'} />
      </PressableScale>
      <Text style={styles.advice}>{insight.advice}</Text>
      {open ? (
        <View style={styles.drills}>
          {insight.drills.map((d) => (
            <View key={d.name} style={styles.drill}>
              <Text style={styles.drillName}>
                {d.name} <Text style={styles.drillReps}>· {d.reps}</Text>
              </Text>
              <Text style={styles.drillHow}>{d.how}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.more}>
          Tap for {insight.drills.length} drill{insight.drills.length === 1 ? '' : 's'}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  card: { gap: 10, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  why: { color: palette.muted, fontSize: 13, marginTop: 2 },
  advice: { color: palette.text, fontSize: 14, lineHeight: 20 },
  more: { color: palette.accent, fontSize: 13, fontWeight: '700' },
  drills: { gap: 10 },
  drill: { gap: 3, padding: 12, borderRadius: 12, backgroundColor: palette.raised },
  drillName: { color: palette.text, fontSize: 14, fontWeight: '800' },
  drillReps: { color: palette.accent, fontWeight: '700' },
  drillHow: { color: palette.muted, fontSize: 13, lineHeight: 18 },
  empty: { color: palette.muted, fontSize: 14 },
  footnote: { color: palette.faint, fontSize: 12, textAlign: 'center' },
});
