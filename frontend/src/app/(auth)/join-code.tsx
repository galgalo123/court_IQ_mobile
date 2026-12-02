import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Badge, ErrorText, HeroCard, Ionicons } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { Field, PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { leagueName } from '@/features/league';
import { onboarding } from '@/features/onboarding';
import { previewCodeOnServer, type CodePreview } from '@/lib/api';
import { haptics } from '@/lib/haptics';

export default function JoinCode() {
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<CodePreview | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  async function check() {
    if (!code.trim()) {
      haptics.warning();
      return setError('Enter the team code from your manager.');
    }

    setError('');
    setPreview(null);
    setChecking(true);
    try {
      const result = await previewCodeOnServer(code);
      if (!result.valid) {
        haptics.error();
        return setError(result.reason ?? 'This code is not valid.');
      }
      haptics.success();
      setPreview(result);
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not check the code.');
    } finally {
      setChecking(false);
    }
  }

  function continueJoin() {
    onboarding.join = { code: code.trim().toUpperCase() };
    router.push('/join-account');
  }

  return (
    <OnboardingScreen
      step={1}
      total={2}
      label="JOIN A TEAM"
      title="Enter your team code"
      body="Your team manager can find it on their Team tab."
      footer={
        preview ? (
          <PrimaryButton label={`Join ${preview.teamName}`} icon="arrow-forward" onPress={continueJoin} />
        ) : (
          <PrimaryButton label="Check code" icon="search" onPress={check} loading={checking} />
        )
      }
    >
      <Field
        label="Team code"
        icon="key-outline"
        value={code}
        onChangeText={(v) => {
          setCode(v.toUpperCase());
          setPreview(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="K7QF2M9T"
        maxLength={12}
        onSubmitEditing={check}
        style={styles.codeInput}
      />
      <ErrorText>{error}</ErrorText>

      {preview ? (
        <Animated.View entering={FadeInDown.springify().damping(14)}>
          <HeroCard>
            <View style={styles.found}>
              <Ionicons name="checkmark-circle" size={18} color={palette.success} />
              <Text style={styles.foundText}>TEAM FOUND</Text>
            </View>
            <Text style={styles.teamName}>{preview.teamName}</Text>
            <View style={styles.badges}>
              <Badge label={preview.gender === 'men' ? 'MEN’S' : 'WOMEN’S'} tone="info" />
              {(preview.leagueIds ?? []).map((id) => (
                <Badge key={id} label={leagueName(id).toUpperCase()} tone="accent" />
              ))}
            </View>
          </HeroCard>
        </Animated.View>
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  codeInput: { fontSize: 20, fontWeight: '800', letterSpacing: 4 },
  found: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foundText: { color: palette.success, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  teamName: { color: palette.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
