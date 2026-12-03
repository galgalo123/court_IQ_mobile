import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  type PressableProps,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CourtLines } from '@/components/court-art';
import { avatarGradient, gradients, palette } from '@/constants/palette';
import { haptics } from '@/lib/haptics';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export type Tone = 'accent' | 'success' | 'warning' | 'error' | 'info' | 'violet' | 'neutral';

const TONES: Record<Tone, { fg: string; bg: string }> = {
  accent: { fg: palette.accent, bg: palette.accentSoft },
  success: { fg: palette.success, bg: palette.successSoft },
  warning: { fg: palette.warning, bg: palette.warningSoft },
  error: { fg: palette.error, bg: palette.errorSoft },
  info: { fg: palette.info, bg: palette.infoSoft },
  violet: { fg: palette.violet, bg: palette.violetSoft },
  neutral: { fg: palette.muted, bg: palette.raised },
};

export function toneColors(tone: Tone) {
  return TONES[tone];
}

const SPRING = { damping: 15, stiffness: 320, mass: 0.6 };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ---------- Pressables ----------

// A Pressable that springs down a little when touched and gives a light haptic tap.
export function PressableScale({
  children,
  style,
  onPress,
  disabled,
  scaleTo = 0.96,
  haptic = 'tap',
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: keyof typeof haptics | 'none';
  children?: ReactNode;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={() => {
        scale.set(withSpring(scaleTo, SPRING));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, SPRING));
      }}
      onPress={(e) => {
        if (haptic !== 'none') haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, animated, disabled && styles.disabled]}
    >
      {children}
    </AnimatedPressable>
  );
}

// The main call to action: an orange gradient pill.
export function GradientButton({
  label,
  onPress,
  disabled,
  loading,
  icon,
  size = 'lg',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressableScale onPress={onPress} disabled={disabled || loading} haptic="press" style={[styles.btnShadow, style]}>
      <LinearGradient
        colors={gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.btn, size === 'md' && styles.btnMd]}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={size === 'md' ? 18 : 20} color="#fff" /> : null}
            <Text style={[styles.btnText, size === 'md' && styles.btnTextMd]}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </PressableScale>
  );
}

// A quieter button with a border, for secondary actions.
export function GhostButton({
  label,
  onPress,
  icon,
  tone = 'neutral',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  tone?: Tone;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const color = tone === 'neutral' ? palette.text : TONES[tone].fg;
  return (
    <PressableScale onPress={onPress} disabled={disabled} style={[styles.ghost, style]}>
      {icon ? <Ionicons name={icon} size={18} color={color} /> : null}
      <Text style={[styles.ghostText, { color }]}>{label}</Text>
    </PressableScale>
  );
}

export function IconButton({
  icon,
  onPress,
  tone = 'neutral',
  size = 44,
  accessibilityLabel,
}: {
  icon: IconName;
  onPress: () => void;
  tone?: Tone;
  size?: number;
  accessibilityLabel: string;
}) {
  const t = TONES[tone];
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={[styles.iconBtn, { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg }]}
    >
      <Ionicons name={icon} size={size * 0.45} color={tone === 'neutral' ? palette.text : t.fg} />
    </PressableScale>
  );
}

// ---------- Surfaces ----------

export function Card({
  children,
  onPress,
  style,
  padded = true,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const body = [styles.card, padded && styles.cardPad, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} style={body}>
      {children}
    </PressableScale>
  );
}

// A card with a soft gradient fill, for the most important thing on a screen.
export function HeroCard({
  children,
  colors = gradients.court,
  style,
  onPress,
}: {
  children: ReactNode;
  colors?: readonly [string, string, ...string[]];
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const inner = (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, style]}>
      <View style={styles.heroGlow} pointerEvents="none" />
      {children}
    </LinearGradient>
  );
  if (!onPress) return inner;
  return (
    <PressableScale onPress={onPress} scaleTo={0.98}>
      {inner}
    </PressableScale>
  );
}

// ---------- Screen shell ----------

// On the web the tab bar floats over the top of the page, so content starts below it.
const WEB_TABS_GAP = Platform.OS === 'web' ? { paddingTop: 84 } : null;

// Every tab screen: safe area, a warm glow at the top, an animated header and scrolling content.
export function Screen({
  kicker,
  title,
  subtitle,
  right,
  children,
  scroll = true,
  glow = gradients.court,
}: {
  kicker?: string;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  glow?: readonly [string, string, ...string[]];
}) {
  const header =
    title || kicker ? (
      <Animated.View entering={FadeInDown.duration(450)} style={styles.header}>
        <View style={styles.headerText}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </Animated.View>
    ) : null;

  return (
    <View style={styles.screen}>
      <LinearGradient colors={glow} style={styles.glow} pointerEvents="none" />
      {/* Faint court lines behind every header: the app's signature, kept quiet so content stays readable. */}
      <CourtLines opacity={0.07} style={styles.screenCourt} />
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        {scroll ? (
          <ScrollView contentContainerStyle={[styles.content, WEB_TABS_GAP]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {header}
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.content, WEB_TABS_GAP, styles.flex]}>
            {header}
            {children}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

// Slides each item up into place, one after another.
export function Reveal({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(80 + index * 60).duration(420)} style={style}>
      {children}
    </Animated.View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionText}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------- Small pieces ----------

// A person's (or team's) photo, or their initials on a colour picked from their name when there is no
// photo or it can't load. `square` rounds the corners instead of making a circle, for team logos.
export function Avatar({
  name,
  size = 44,
  ring = false,
  uri,
  square = false,
}: {
  name: string;
  size?: number;
  ring?: boolean;
  uri?: string | null;
  square?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const initials =
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?';
  const radius = square ? size * 0.28 : size / 2;
  const showPhoto = !!uri && failed !== uri;
  return (
    <View style={ring ? [styles.ring, { borderRadius: radius + 4 }] : undefined}>
      {showPhoto ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: radius, backgroundColor: palette.raised }}
          contentFit="cover"
          transition={200}
          onError={() => setFailed(uri)}
          accessibilityLabel={`Photo of ${name}`}
        />
      ) : (
        <LinearGradient
          colors={avatarGradient(name)}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{initials}</Text>
        </LinearGradient>
      )}
    </View>
  );
}

export function Badge({ label, tone = 'neutral', icon, dot }: { label: string; tone?: Tone; icon?: IconName; dot?: boolean }) {
  const t = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      {dot ? <PulseDot color={t.fg} /> : null}
      {icon ? <Ionicons name={icon} size={12} color={t.fg} /> : null}
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

// A dot that breathes, for "live" indicators.
export function PulseDot({ color = palette.error }: { color?: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.25, { duration: 800 }), -1, true));
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, animated]} />;
}

export function IconBubble({ icon, tone = 'accent', size = 40 }: { icon: IconName; tone?: Tone; size?: number }) {
  const t = TONES[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.5} color={t.fg} />
    </View>
  );
}

export function StatTile({
  label,
  value,
  sub,
  tone,
  style,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.stat, style]}>
      <Text style={[styles.statValue, tone && { color: TONES[tone].fg }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

// Two to four mutually exclusive options with a sliding highlight.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <PressableScale
            key={o.value}
            haptic="select"
            scaleTo={0.97}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

// A friendly empty state with an icon.
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <IconBubble icon={icon} tone="accent" size={56} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action}
    </View>
  );
}

// "Step 2 of 4" bar for onboarding.
export function StepProgress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressRow}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={styles.progressTrack}>
            {i < step ? (
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            ) : null}
          </View>
        ))}
      </View>
      <Text style={styles.kicker}>
        STEP {step} OF {total} · {label}
      </Text>
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <Animated.View entering={FadeInDown.duration(250)} style={styles.errorBox}>
      <Ionicons name="alert-circle" size={18} color={palette.error} />
      <Text style={styles.errorText}>{children}</Text>
    </Animated.View>
  );
}

export { Ionicons };

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.45 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 360 },
  screenCourt: { top: -40, height: 380, transform: [{ scale: 1.25 }] },
  // iOS shows a floating tab bar over the bottom of every tab, so leave room for it there.
  content: { padding: 20, paddingBottom: Platform.OS === 'ios' ? 120 : 40, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 6, marginTop: 4 },
  headerText: { flex: 1, gap: 4 },
  kicker: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.6 },
  title: { color: palette.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { color: palette.muted, fontSize: 15, lineHeight: 21 },

  btnShadow: {
    borderRadius: 18,
    shadowColor: palette.accent,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  btn: { height: 58, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22 },
  btnMd: { height: 46, borderRadius: 14 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: 0.2 },
  btnTextMd: { fontSize: 15 },
  ghost: { height: 50, borderRadius: 16, borderWidth: 1, borderColor: palette.borderStrong, backgroundColor: palette.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  ghostText: { fontSize: 15, fontWeight: '700' },
  iconBtn: { alignItems: 'center', justifyContent: 'center' },

  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 22 },
  cardPad: { padding: 18, gap: 10 },
  hero: { borderRadius: 26, padding: 20, gap: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  heroGlow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -70, top: -90, backgroundColor: palette.accentGlow, opacity: 0.35 },

  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  sectionText: { color: palette.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  sectionAction: { color: palette.accent, fontSize: 14, fontWeight: '700' },

  ring: { padding: 3, borderWidth: 2, borderColor: palette.accent },
  avatarText: { color: '#fff', fontWeight: '800' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  dot: { width: 7, height: 7, borderRadius: 4 },

  stat: { flex: 1, backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 2 },
  statValue: { color: palette.text, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  statLabel: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  statSub: { color: palette.faint, fontSize: 11 },

  segment: { flexDirection: 'row', backgroundColor: palette.surface, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: palette.border },
  segmentItem: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: palette.raised, borderWidth: 1, borderColor: palette.borderStrong },
  segmentText: { color: palette.muted, fontSize: 14, fontWeight: '700' },
  segmentTextOn: { color: palette.text },

  empty: { alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 20, backgroundColor: palette.surface, borderRadius: 22, borderWidth: 1, borderColor: palette.border, borderStyle: 'dashed' },
  emptyTitle: { color: palette.text, fontSize: 17, fontWeight: '800', marginTop: 4 },
  emptyBody: { color: palette.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },

  progressWrap: { gap: 10 },
  progressRow: { flexDirection: 'row', gap: 6 },
  progressTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: palette.raised, overflow: 'hidden' },

  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.errorSoft, borderRadius: 14, padding: 12 },
  errorText: { color: palette.error, fontSize: 14, flex: 1, lineHeight: 19 },
});
