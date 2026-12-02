import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorText, Ionicons, PressableScale } from '@/components/kit';
import { Field, PrimaryButton } from '@/components/ui';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { APP_ROLE } from '@/features/roles';
import { getTeamOnServer, signInOnServer, toAppTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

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
      const team = toAppTeam(await getTeamOnServer(account.teamId ?? 0));
      haptics.success();
      signIn({
        name: account.name,
        email: account.email,
        role: APP_ROLE[account.role] ?? 'Player',
        serverId: account.id,
        team,
      });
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
      <View style={styles.orb} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.logoWrap}>
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
                <Ionicons name="basketball" size={44} color="#fff" />
              </LinearGradient>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(120).duration(500)} style={styles.titleBlock}>
              <Text style={styles.brand}>
                Court<Text style={styles.brandAccent}>IQ</Text>
              </Text>
              <Text style={styles.tagline}>Every bucket, every assist, every minute. Live.</Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(220).duration(500)} style={styles.form}>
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
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(350).duration(500)} style={styles.paths}>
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
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 480 },
  orb: { position: 'absolute', width: 340, height: 340, borderRadius: 170, top: -140, alignSelf: 'center', backgroundColor: palette.accentGlow, opacity: 0.25 },
  content: { padding: 24, gap: 26, flexGrow: 1, justifyContent: 'center' },
  logoWrap: { alignSelf: 'center', shadowColor: palette.accent, shadowOpacity: 0.6, shadowRadius: 30, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  logo: { width: 92, height: 92, borderRadius: 30, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  titleBlock: { alignItems: 'center', gap: 8 },
  brand: { color: palette.text, fontSize: 44, fontWeight: '900', letterSpacing: -1.5 },
  brandAccent: { color: palette.accent },
  tagline: { color: palette.muted, fontSize: 15, textAlign: 'center' },
  form: { gap: 16 },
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
