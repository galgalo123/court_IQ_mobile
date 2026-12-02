import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { FixtureCard } from '@/components/fixture-list';
import { splitFixtures } from '@/features/fixtures';
import { leagueNames } from '@/features/league';
import { positionLabel } from '@/features/profile';
import { useFixtures } from '@/lib/use-fixtures';
import { useProfile } from '@/lib/use-profile';

export default function PlayerHome() {
  const { user } = useAuth();
  const { profile, loading } = useProfile();
  const { fixtures } = useFixtures();
  const { upcoming, results } = splitFixtures(fixtures ?? []);
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>PLAYER</Text>
        <Text style={styles.title}>Hi, {firstName}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>YOUR TEAM</Text>
          <Text style={styles.big}>{user?.team?.name ?? 'No team yet'}</Text>
          <Text style={styles.muted}>{leagueNames(user?.team?.leagueIds)}</Text>
          {user?.team?.homeVenue ? <Text style={styles.muted}>{user.team.homeVenue}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>YOUR PROFILE</Text>
          {loading ? (
            <Text style={styles.muted}>Loading...</Text>
          ) : (
            <View style={styles.grid}>
              <Detail label="Position" value={positionLabel(profile?.position)} />
              <Detail label="Height" value={profile?.height ?? '—'} />
              <Detail label="Gender" value={profile?.gender === 'men' ? "Men's" : profile?.gender === 'women' ? "Women's" : '—'} />
            </View>
          )}
        </View>

        <Text style={styles.label}>UPCOMING GAMES</Text>
        {upcoming.length === 0 ? (
          <Text style={styles.body}>No games scheduled. Your team’s schedule appears here once the manager adds games.</Text>
        ) : (
          upcoming.slice(0, 3).map((f) => <FixtureCard key={f.id} fixture={f} />)
        )}

        {results.length > 0 ? (
          <>
            <Text style={styles.label}>RECENT RESULTS</Text>
            {results.slice(0, 3).map((f) => (
              <FixtureCard key={f.id} fixture={f} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 16 },
  kicker: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 32, fontWeight: '700' },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 8 },
  label: { color: palette.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  big: { color: palette.text, fontSize: 22, fontWeight: '700' },
  body: { color: palette.text, fontSize: 15, lineHeight: 22 },
  muted: { color: palette.muted, fontSize: 14 },
  grid: { flexDirection: 'row', gap: 12 },
  detail: { flex: 1, gap: 4 },
  value: { color: palette.text, fontSize: 16, fontWeight: '600' },
});