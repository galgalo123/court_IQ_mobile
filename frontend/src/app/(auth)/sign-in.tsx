import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CourtLines, GlassCard } from '@/components/court-art';
import { ErrorText, Ionicons, PressableScale, type IconName } from '@/components/kit';
import { Field, PrimaryButton } from '@/components/ui';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { APP_ROLE } from '@/features/roles';
import { signInOnServer, toAppTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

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
