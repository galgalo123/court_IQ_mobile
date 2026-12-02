import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { palette } from '@/constants/palette';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// A shooting-percentage ring that fills up when it appears, with the makes and attempts underneath.
export function Ring({
  label,
  made,
  attempts,
  size = 92,
  color = palette.accent,
  delay = 0,
}: {
  label: string;
  made: number;
  attempts: number;
  size?: number;
  color?: string;
  delay?: number;
}) {
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const pct = attempts === 0 ? 0 : made / attempts;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withDelay(200 + delay, withTiming(pct, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [fill, pct, delay]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circumference * (1 - fill.value) }));

  return (
    <View style={styles.ring} accessibilityLabel={`${label}: ${attempts === 0 ? 'no attempts' : `${Math.round(pct * 100)} percent, ${made} of ${attempts}`}`}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={palette.raised} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[circumference, circumference]}
            animatedProps={props}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={[styles.ringPct, { fontSize: size * 0.24 }]}>{attempts === 0 ? '—' : `${Math.round(pct * 100)}%`}</Text>
        </View>
      </View>
      <Text style={styles.ringLabel}>{label}</Text>
      <Text style={styles.ringSub}>
        {made}/{attempts}
      </Text>
    </View>
  );
}

// A small trend line with a soft fill, for points game by game. The last point is marked.
export function Sparkline({
  values,
  width = 140,
  height = 44,
  color = palette.accent,
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pad = 4;
  const x = (i: number) => pad + (i / (values.length - 1)) * (width - pad * 2);
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (height - pad * 2);
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)} ${height} L${x(0).toFixed(1)} ${height} Z`;
  const last = values.length - 1;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.35} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#spark)" />
      <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x(last)} cy={y(values[last])} r={4} fill={color} stroke={palette.background} strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', gap: 4, flex: 1 },
  ringCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringPct: { color: palette.text, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ringLabel: { color: palette.text, fontSize: 13, fontWeight: '800', marginTop: 4 },
  ringSub: { color: palette.muted, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
