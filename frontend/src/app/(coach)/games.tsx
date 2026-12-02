import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FixtureList } from '@/components/fixture-list';
import { palette } from '@/constants/palette';
import { useFixtures } from '@/lib/use-fixtures';

export default function CoachGames() {
  const { fixtures, error } = useFixtures();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>GAMES</Text>
        <Text style={styles.title}>Schedule</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {fixtures ? <FixtureList fixtures={fixtures} emptyText="The team manager hasn't added any games yet." /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 16 },
  kicker: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 32, fontWeight: '700' },
  error: { color: palette.error, fontSize: 14 },
});
