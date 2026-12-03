import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CourtLines, GlassCard } from '@/components/court-art';
import { ErrorText, Ionicons, PressableScale, PulseDot, type IconName } from '@/components/kit';
import { Field, PrimaryButton } from '@/components/ui';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { APP_ROLE } from '@/features/roles';
import { signInOnServer, toAppTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Example plays for the live preview card, showing what recording a game looks like.
const PLAYS: { clock: string; who: string; what: string; us: number; them: number; opp?: boolean }[] = [
  { clock: '2:14', who: '#7 A. Silva', what: '3PT made · assist #5', us: 91, them: 87 },
  { clock: '1:58', who: 'KPA #8 Wekesa', what: '2PT made', us: 91, them: 89, opp: true },
  { clock: '1:31', who: '#10 B. Oduor', what: 'Defensive rebound', us: 91, them: 89 },
  { clock: '1:12', who: '#30 E. Njoroge', what: '2PT made · assist #7', us: 93, them: 89 },
];

const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'cloud-offline-outline', label: 'Records offline' },
  { icon: 'stats-chart', label: 'Live box scores' },
  { icon: 'medkit-outline', label: 'Team doctor' },
];

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (!identifier.trim() || !password) {
      haptics.warning();
      return setError('Enter your email or phone number and password.');
    }

    setError('');
    setSubmitting(true);
    try {
      const account = await signInOnServer(identifier.trim(), password);
      haptics.success();
      signIn(
        {
          name: account.name,
          email: account.email,
          role: APP_ROLE[account.role] ?? 'Player',
          serverId: account.id,
          approved: account.approved,
          team: toAppTeam(account.team),
        },
        account.token ?? '',
      );
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.court} style={styles.glow} />
      <CourtLines animate opacity={0.22} style={styles.court} />
      <LinearGradient colors={['transparent', palette.background]} style={styles.fade} pointerEvents="none" />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.hero}>
              <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.logoWrap}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
                  <Ionicons name="basketball" size={40} color="#fff" />
                </LinearGradient>
              </Animated.View>
              <Animated.View entering={FadeInDown.delay(120).duration(500)} style={styles.titleBlock}>
                <Text style={styles.brand}>
                  Court<Text style={styles.brandAccent}>IQ</Text>
                </Text>
                <Text style={styles.tagline}>Every bucket, every assist, every minute. Live.</Text>
              </Animated.View>
            </View>

            <Animated.View entering={FadeInDown.delay(260).duration(500)}>
              <LivePreview />
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(360).duration(500)}>
              <GlassCard style={styles.form}>
                <Field
                  label="Email or phone number"
                  icon="person-outline"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  autoComplete="username"
                  placeholder="0712 345 678"
                />
                <Field
                  label="Password"
                  icon="lock-closed-outline"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password"
                  onSubmitEditing={submit}
                />
                <ErrorText>{error}</ErrorText>
                <PrimaryButton label="Sign in" icon="arrow-forward" onPress={submit} loading={submitting} />
                <PressableScale haptic="tap" onPress={() => router.push('/forgot-password')} style={styles.forgot}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </PressableScale>
              </GlassCard>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(450).duration(500)} style={styles.features}>
              {FEATURES.map((f) => (
                <View key={f.label} style={styles.feature}>
                  <Ionicons name={f.icon} size={14} color={palette.accent} />
                  <Text style={styles.featureText}>{f.label}</Text>
                </View>
              ))}
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(520).duration(500)} style={styles.paths}>
              <View style={styles.dividerRow}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>NEW HERE?</Text>
                <View style={styles.divider} />
              </View>
              <PressableScale onPress={() => router.push('/manager-account')} style={styles.path}>
                <View style={[styles.pathIcon, { backgroundColor: palette.accentSoft }]}>
                  <Ionicons name="trophy" size={20} color={palette.accent} />
                </View>
                <View style={styles.pathText}>
                  <Text style={styles.pathTitle}>Create a team</Text>
                  <Text style={styles.pathBody}>For team managers</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.muted} />
              </PressableScale>
              <PressableScale onPress={() => router.push('/join-code')} style={styles.path}>
                <View style={[styles.pathIcon, { backgroundColor: palette.violetSoft }]}>
                  <Ionicons name="key" size={20} color={palette.violet} />
                </View>
                <View style={styles.pathText}>
                  <Text style={styles.pathTitle}>Join with a team code</Text>
                  <Text style={styles.pathBody}>Players, coaches and team doctors</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.muted} />
              </PressableScale>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// A small live scoreboard that cycles through example plays.
function LivePreview() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % PLAYS.length), 2600);
    return () => clearInterval(id);
  }, []);
  const play = PLAYS[i];
  return (
    <GlassCard style={styles.preview}>
      <View style={styles.previewTop}>
        <View style={styles.liveTag}>
          <PulseDot />
          <Text style={styles.liveText}>LIVE · Q4 {play.clock}</Text>
        </View>
        <Text style={styles.previewHint}>Example game</Text>
      </View>
      <View style={styles.scoreRow}>
        <Text style={styles.abbr}>SMK</Text>
        <Animated.Text key={`us-${play.us}`} entering={ZoomIn.springify().damping(12)} style={styles.score}>
          {play.us}
        </Animated.Text>
        <Text style={styles.dash}>–</Text>
        <Animated.Text key={`them-${play.them}`} entering={ZoomIn.springify().damping(12)} style={styles.score}>
          {play.them}
        </Animated.Text>
        <Text style={[styles.abbr, styles.abbrOpp]}>KPA</Text>
      </View>
      <Animated.View key={i} entering={FadeIn.duration(300)} exiting={FadeOut.duration(200)} style={styles.play}>
        <View style={[styles.playDot, { backgroundColor: play.opp ? palette.info : palette.success }]} />
        <Text style={styles.playWho}>{play.who}</Text>
        <Text style={styles.playWhat} numberOfLines={1}>
          {play.what}
        </Text>
      </Animated.View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 8 },
  forgotText: { color: palette.muted, fontSize: 14, fontWeight: '700' },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 520 },
  court: { top: 30, height: 420, paddingHorizontal: 16 },
  fade: { position: 'absolute', top: 300, left: 0, right: 0, height: 200 },
  content: { padding: 22, gap: 18, flexGrow: 1, justifyContent: 'center', paddingBottom: 36 },
  hero: { alignItems: 'center', gap: 14, paddingTop: 18 },
  logoWrap: { shadowColor: palette.accent, shadowOpacity: 0.6, shadowRadius: 30, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  logo: { width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  titleBlock: { alignItems: 'center', gap: 6 },
  brand: { color: palette.text, fontSize: 46, fontWeight: '900', letterSpacing: -1.5 },
  brandAccent: { color: palette.accent },
  tagline: { color: palette.muted, fontSize: 15, textAlign: 'center' },

  preview: { gap: 10, paddingVertical: 14 },
  previewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveText: { color: palette.error, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  previewHint: { color: palette.faint, fontSize: 11, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  abbr: { color: palette.accent, fontSize: 13, fontWeight: '900', letterSpacing: 1.5, width: 40, textAlign: 'center' },
  abbrOpp: { color: palette.info },
  score: { color: palette.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -1, minWidth: 58, textAlign: 'center' },
  dash: { color: palette.faint, fontSize: 28, fontWeight: '700' },
  play: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  playDot: { width: 8, height: 8, borderRadius: 4 },
  playWho: { color: palette.text, fontSize: 13, fontWeight: '800' },
  playWhat: { color: palette.muted, fontSize: 13, flex: 1 },

  form: { gap: 16 },
  features: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 30, borderRadius: 999, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  featureText: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  paths: { gap: 12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  divider: { flex: 1, height: 1, backgroundColor: palette.border },
  dividerText: { color: palette.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  path: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: palette.surface, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 14 },
  pathIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pathText: { flex: 1, gap: 2 },
  pathTitle: { color: palette.text, fontSize: 16, fontWeight: '800' },
  pathBody: { color: palette.muted, fontSize: 13 },
});
