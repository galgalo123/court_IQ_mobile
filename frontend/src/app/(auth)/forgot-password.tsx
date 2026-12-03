import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Card, ErrorText, IconBubble } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { Field, PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { resetPasswordOnServer } from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Setting a new password with the 6-digit code from the team manager. There's no email or SMS service,
// so the code comes from the manager (or, for the manager, from the head coach) in person or by message.
export default function ForgotPassword() {
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (!identifier.trim()) return fail('Enter the phone number or email you sign in with.');
    if (!/^\d{6}$/.test(code.trim())) return fail('The reset code is 6 digits.');
    if (password.length < 8) return fail('Your new password must be at least 8 characters.');
    setError('');
    setBusy(true);
    try {
      await resetPasswordOnServer(identifier.trim(), code.trim(), password);
      haptics.success();
      setDone(true);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  }

  function fail(message: string) {
    haptics.warning();
    setError(message);
  }

  if (done) {
    return (
      <OnboardingScreen
        title="Password changed"
        body="Sign in with your new password. You were signed out on your other devices."
        footer={<PrimaryButton label="Back to sign in" icon="arrow-forward" onPress={() => router.back()} />}
      >
        <Animated.View entering={ZoomIn.springify().damping(13)} style={styles.badge}>
          <IconBubble icon="checkmark-circle" tone="success" size={72} />
        </Animated.View>
      </OnboardingScreen>
    );
  }

  return (
    <OnboardingScreen
      title="Forgot your password?"
      body="Ask your team manager for a reset code. They make one from the Team tab. Managers get theirs from the head coach."
      footer={<PrimaryButton label="Set new password" icon="key" onPress={submit} loading={busy} />}
    >
      <Card style={styles.how}>
        <Step n="1" text="Your manager taps your name in the Team tab, then Reset password" />
        <Step n="2" text="They give you the 6-digit code. It works for 30 minutes" />
        <Step n="3" text="Enter it here with your new password" />
      </Card>
      <Field
        label="Phone number or email"
        icon="person-outline"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="0712 345 678"
      />
      <Field
        label="Reset code"
        icon="keypad-outline"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        placeholder="6 digits"
        maxLength={6}
      />
      <Field
        label="New password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        placeholder="At least 8 characters"
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
    </OnboardingScreen>
  );
}

function Step({ n, text }: { n: string; text: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{n}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center' },
  how: { gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: palette.accent, fontWeight: '900', fontSize: 13 },
  stepText: { flex: 1, color: palette.text, fontSize: 14 },
});
