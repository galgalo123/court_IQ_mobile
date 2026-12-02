import { BlurView } from 'expo-blur';
import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { palette } from '@/constants/palette';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// A FIBA half court drawn to scale (15 m wide, 33.3 px per metre): sidelines and baseline, the key, the
// free-throw circle, the 6.75 m three-point line, the restricted area, backboard and rim, and half of
// the centre circle at the top.
const COURT_PATHS = [
  'M10 10 H490 V460 H10 Z', // boundary, half-way line at the top
  'M168 460 V267 H332 V460', // the key (4.9 m wide, 5.8 m to the free-throw line)
  'M190 267 A60 60 0 0 0 310 267', // free-throw circle, top half
  'M190 267 A60 60 0 0 1 310 267', // free-throw circle, bottom half
  'M40 460 V327 A225 225 0 0 1 460 327 V460', // three-point line
  'M208 420 A42 42 0 0 1 292 420', // restricted area
  'M220 420 H280', // backboard
  'M190 10 A60 60 0 0 0 310 10', // centre circle
];
const DASH = 1400;

function CourtPath({ d, index, animate, color, width }: { d: string; index: number; animate: boolean; color: string; width: number }) {
  const offset = useSharedValue(animate ? DASH : 0);
  useEffect(() => {
    if (!animate) return;
    offset.set(withDelay(150 + index * 120, withTiming(0, { duration: 1600, easing: Easing.out(Easing.cubic) })));
  }, [animate, index, offset]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));
  return (
    <AnimatedPath
      d={d}
      stroke={color}
      strokeWidth={width}
      fill="none"
      strokeLinecap="round"
      strokeDasharray={animate ? [DASH, DASH] : undefined}
      animatedProps={props}
    />
  );
}

// Court lines as a background motif. With `animate`, the lines draw themselves in one after another.
export function CourtLines({
  animate = false,
  color = palette.accent,
  opacity = 0.18,
  strokeWidth = 2,
  style,
}: {
  animate?: boolean;
  color?: string;
  opacity?: number;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View pointerEvents="none" style={[styles.court, { opacity }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 500 470" preserveAspectRatio="xMidYMid meet">
        {COURT_PATHS.map((d, i) => (
          <CourtPath key={i} d={d} index={i} animate={animate} color={color} width={strokeWidth} />
        ))}
        <Circle cx={250} cy={408} r={7.5} stroke={color} strokeWidth={strokeWidth} fill="none" />
      </Svg>
    </View>
  );
}

// A frosted-glass panel. Blurs whatever is behind it on iOS, Android and the web.
export function GlassCard({ children, style, intensity = 35 }: { children: ReactNode; style?: StyleProp<ViewStyle>; intensity?: number }) {
  return (
    <View style={[styles.glassWrap, style]}>
      <BlurView
        intensity={intensity}
        tint="dark"
        experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.glassTint} pointerEvents="none" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  court: { position: 'absolute', left: 0, right: 0 },
  glassWrap: { borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 18, gap: 14 },
  glassTint: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(19,21,29,0.55)' },
});
