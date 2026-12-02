import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FixtureCard } from '@/components/fixture-list';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { useFixtures } from '@/lib/use-fixtures';

export default function ManagerHome() {
  const { user } = useAuth();
  const { fixtures } = useFixtures();
  const team = user?.team;
  const firstName = user?.name.split(' ')[0] ?? 'there';
  const { upcoming, results } = splitFixtures(fixtures ?? []);
  const next = upcoming[0];
  const last = results[0];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>{team?.name.toUpperCase() ?? 'TEAM MANAGER'}</Text>
        <Text style={styles.title}>Hi, {firstName}.</Text>
        <Text style={styles.muted}>{leagueNames(team?.leagueIds)}</Text>

        <Text style={styles.label}>NEXT GAME</Text>
        {next ? (
          <>
            <FixtureCard fixture={next} />
            <Pressable style={styles.primary} onPress={() => router.push('/live')}>
              <Text style={styles.primaryText}>Start live stats</Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.body}>No games scheduled.</Text>
            <Pressable style={styles.primary} onPress={() => router.push('/games')}>
              <Text style={styles.primaryText}>Add a game</Text>
            </Pressable>
          </View>
        )}

        {last ? (
          <>
            <Text style={styles.label}>LAST RESULT</Text>
            <FixtureCard fixture={last} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 10 },
  kicker: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 32, fontWeight: '700' },
  label: { color: palette.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginTop: 18 },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 8 },
  body: { color: palette.text, fontSize: 15 },
  muted: { color: palette.muted, fontSize: 14 },
  primary: { backgroundColor: palette.text, borderRadius: 12, height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  primaryText: { color: palette.inverse, fontSize: 16, fontWeight: '700' },
});
