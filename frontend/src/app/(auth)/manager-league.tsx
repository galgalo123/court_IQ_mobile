import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeaguePicker } from '@/components/league-picker';
import { PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { onboarding } from '@/features/onboarding';

export default function ManagerLeague() {
  const gender = onboarding.manager.gender ?? 'men';
  const [selected, setSelected] = useState<string[]>(onboarding.manager.leagueIds ?? []);
  const [error, setError] = useState('');

  function next() {
    if (selected.length === 0) return setError('Choose at least one league.');
    setError('');
    onboarding.manager = { ...onboarding.manager, leagueIds: selected };
    router.push('/manager-team');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.step}>STEP 3 OF 4 · YOUR TEAM</Text>
        <Text style={styles.title}>Choose your leagues</Text>
        <Text style={styles.body}>
          Pick every league the team plays in this season, for example the KBF Premier League and KUSA. You can change
          this later.
        </Text>

        <LeaguePicker gender={gender} selected={selected} onChange={setSelected} />

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label="Next" onPress={next} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 14 },
  step: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 30, fontWeight: '700' },
  body: { color: palette.muted, fontSize: 15, lineHeight: 22, marginBottom: 8 },
  error: { color: palette.error, fontSize: 14 },
});
