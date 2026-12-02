import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { gradients, palette } from '@/constants/palette';

// A small bar chart whose bars grow up from the floor when it appears.
export function GrowingBars({ values, labels, height = 140 }: { values: number[]; labels: string[]; height?: number }) {
  const max = Math.max(1, ...values);
  const best = values.indexOf(Math.max(...values));
  return (
    <View style={[styles.chart, { height: height + 44 }]}>
      {values.map((v, i) => (
        <Bar key={i} value={v} ratio={v / max} index={i} height={height} label={labels[i]} highlight={i === best} />
      ))}
    </View>
  );
}

function Bar({ value, ratio, index, height, label, highlight }: { value: number; ratio: number; index: number; height: number; label: string; highlight: boolean }) {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.set(withDelay(150 + index * 90, withSpring(ratio, { damping: 14, stiffness: 120 })));
  }, [grow, ratio, index]);
  const animated = useAnimatedStyle(() => ({ height: Math.max(6, grow.value * height) }));

  return (
    <View style={styles.col}>
      <Text style={[styles.value, highlight && styles.valueHi]}>{value}</Text>
      <View style={[styles.track, { height }]}>
        <Animated.View style={[styles.bar, animated]}>
          <LinearGradient colors={highlight ? gradients.brand : ['#3A3F52', '#262A36']} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

// Win and loss margins game by game: green bars rise for wins, red bars drop for losses.
export function MarginBars({ margins, labels, height = 70 }: { margins: number[]; labels: string[]; height?: number }) {
  const max = Math.max(1, ...margins.map((m) => Math.abs(m)));
  return (
    <View style={styles.marginChart}>
      {margins.map((m, i) => (
        <MarginBar key={i} margin={m} ratio={Math.abs(m) / max} index={i} height={height} label={labels[i]} />
      ))}
    </View>
  );
}

function MarginBar({ margin, ratio, index, height, label }: { margin: number; ratio: number; index: number; height: number; label: string }) {
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.set(withDelay(150 + index * 70, withSpring(ratio, { damping: 14, stiffness: 120 })));
  }, [grow, ratio, index]);
  const animated = useAnimatedStyle(() => ({ height: Math.max(4, grow.value * height) }));
  const win = margin > 0;
  const color = win ? palette.success : margin < 0 ? palette.error : palette.muted;

  return (
    <View style={styles.col}>
      <View style={[styles.half, { height }]}>
        {win ? <Animated.View style={[styles.marginBar, styles.up, { backgroundColor: color }, animated]} /> : null}
      </View>
      <View style={styles.axis} />
      <View style={[styles.half, styles.halfDown, { height }]}>
        {!win ? <Animated.View style={[styles.marginBar, styles.down, { backgroundColor: color }, animated]} /> : null}
      </View>
      <Text style={[styles.marginValue, { color }]}>{margin > 0 ? `+${margin}` : margin}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

// A horizontal meter for percentages like FG%.
export function Meter({ label, value, sub }: { label: string; value: number; sub?: string }) {
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withDelay(200, withSpring(Math.min(1, value / 100), { damping: 16, stiffness: 90 })));
  }, [fill, value]);
  const animated = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View style={styles.meter}>
      <View style={styles.meterTop}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={styles.meterValue}>
          {value}%{sub ? <Text style={styles.meterSub}>  {sub}</Text> : null}
        </Text>
      </View>
      <View style={styles.meterTrack}>
        <Animated.View style={[styles.meterFill, animated]}>
          <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  track: { width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 10, overflow: 'hidden' },
  value: { color: palette.muted, fontSize: 13, fontWeight: '800' },
  valueHi: { color: palette.accent },
  label: { color: palette.faint, fontSize: 11, fontWeight: '800' },
  marginChart: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  half: { width: '100%', justifyContent: 'flex-end' },
  halfDown: { justifyContent: 'flex-start' },
  axis: { width: '100%', height: 1, backgroundColor: palette.borderStrong },
  marginBar: { width: '100%' },
  up: { borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  down: { borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  marginValue: { fontSize: 12, fontWeight: '900', marginTop: 4, fontVariant: ['tabular-nums'] },
  meter: { gap: 8 },
  meterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  meterLabel: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  meterValue: { color: palette.text, fontSize: 18, fontWeight: '900' },
  meterSub: { color: palette.faint, fontSize: 12, fontWeight: '600' },
  meterTrack: { height: 10, borderRadius: 5, backgroundColor: palette.raised, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 5, overflow: 'hidden' },
});
