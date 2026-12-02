import { router } from 'expo-router';
import { useState } from 'react';

import { ErrorText } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { Field, PrimaryButton } from '@/components/ui';
import { onboarding } from '@/features/onboarding';
import { isValidKenyanPhone } from '@/features/phone';
import { haptics } from '@/lib/haptics';

export default function ManagerAccount() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  function fail(message: string) {
    haptics.warning();
    setError(message);
  }

  function next() {
    if (!name.trim()) return fail('Enter your name.');
    if (!email.includes('@')) return fail('Enter a valid email address.');
    if (!isValidKenyanPhone(phone)) return fail('Enter a valid phone number, for example 0712 345 678.');
    if (password.length < 8) return fail('Password must be at least 8 characters.');
    if (password !== confirm) return fail('Passwords do not match.');

    setError('');
    onboarding.manager = { ...onboarding.manager, name: name.trim(), email: email.trim(), phone: phone.trim(), password };
    router.push('/manager-gender');
  }

  return (
    <OnboardingScreen
      step={1}
      total={4}
      label="YOUR ACCOUNT"
      title="Create your team"
      body="You'll be the team manager: you schedule games, record live stats and invite your players, head coach and team doctor."
      footer={<PrimaryButton label="Continue" icon="arrow-forward" onPress={next} />}
    >
      <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} autoComplete="name" />
      <Field
        label="Email"
        icon="mail-outline"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
      />
      <Field
        label="Phone number"
        icon="call-outline"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="0712 345 678"
        autoComplete="tel"
      />
      <Field
        label="Password"
        icon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        placeholder="At least 8 characters"
      />
      <Field
        label="Confirm password"
        icon="shield-checkmark-outline"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
      />
      <ErrorText>{error}</ErrorText>
    </OnboardingScreen>
  );
}
