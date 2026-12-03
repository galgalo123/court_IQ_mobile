import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { Badge, Card, ErrorText, Ionicons, PressableScale, Reveal } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { palette } from '@/constants/palette';
import { leagueNames } from '@/features/league';
import { onboarding } from '@/features/onboarding';
import { getDirectoryOnServer, type DirectoryTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Step 3: tap your club from the list of known Kenyan teams, which fills in the name, leagues and city.
// Clubs already on CourtIQ are shown but can't be created again; their staff join with the team code.
export default function ManagerFindTeam() {
  const gender = onboarding.manager.gender ?? 'men';
  const [teams, setTeams] = useState<DirectoryTeam[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    getDirectoryOnServer(gender)
      .then(setTeams)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the list of teams.'));
  }, [gender]);

  function pick(t: DirectoryTeam) {
    if (t.onCourtIQ) {
      haptics.warning();
      return;
    }
    haptics.select();
    onboarding.manager = { ...onboarding.manager, teamName: t.name, leagueIds: t.leagueIds, city: t.city ?? undefined };
    router.push('/manager-league');
  }

  function notListed() {
    onboarding.manager = { ...onboarding.manager, teamName: undefined, leagueIds: undefined, city: undefined };
    router.push('/manager-league');
  }

  const q = query.trim().toLowerCase();
  const shown = (teams ?? []).filter((t) => !q || t.name.toLowerCase().includes(q));

  return (
    <OnboardingScreen
      step={3}
      total={5}
      label="YOUR TEAM"
      title="Find your team"
      body={`Tap your ${gender === 'men' ? 'men’s' : 'women’s'} team and we’ll fill in its leagues. You can change anything on the next steps.`}
    >
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search teams"
          placeholderTextColor={palette.faint}
          selectionColor={palette.accent}
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>

      <PressableScale haptic="tap" onPress={notListed} style={styles.notListed}>
        <Ionicons name="add-circle-outline" size={20} color={palette.accent} />
        <Text style={styles.notListedText}>My team isn’t listed</Text>
        <Ionicons name="chevron-forward" size={18} color={palette.muted} />
      </PressableScale>

      <ErrorText>{error}</ErrorText>
      {teams === null && !error ? <ActivityIndicator color={palette.accent} /> : null}

      {shown.map((t, i) => (
        <Reveal key={t.id} index={Math.min(i, 8)}>
          <Card style={[styles.team, t.onCourtIQ && styles.taken]} onPress={() => pick(t)}>
            <View style={styles.teamText}>
              <Text style={styles.teamName}>{t.name}</Text>
              <Text style={styles.meta} numberOfLines={2}>
                {leagueNames(t.leagueIds)}
                {t.city ? ` · ${t.city}` : ''}
              </Text>
              {t.onCourtIQ ? (
                <Text style={styles.takenText}>Already on CourtIQ. Ask its manager for the team code and join from the sign-in screen.</Text>
              ) : t.note ? (
                <Text style={styles.note}>{t.note}</Text>
              ) : null}
            </View>
            {t.onCourtIQ ? <Badge label="ON COURTIQ" tone="success" icon="checkmark-circle" /> : <Ionicons name="chevron-forward" size={18} color={palette.muted} />}
          </Card>
        </Reveal>
      ))}

      {teams && shown.length === 0 ? <Text style={styles.empty}>No team matches “{query}”. Tap “My team isn’t listed”.</Text> : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 50, borderRadius: 16, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  searchInput: { flex: 1, color: palette.text, fontSize: 16, paddingVertical: 12 },
  notListed: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: palette.accent },
  notListedText: { flex: 1, color: palette.accent, fontSize: 15, fontWeight: '800' },
  team: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  taken: { opacity: 0.75 },
  teamText: { flex: 1, gap: 3 },
  teamName: { color: palette.text, fontSize: 16, fontWeight: '800' },
  meta: { color: palette.muted, fontSize: 13 },
  note: { color: palette.warning, fontSize: 12 },
  takenText: { color: palette.success, fontSize: 12 },
  empty: { color: palette.muted, textAlign: 'center', paddingVertical: 12 },
});
