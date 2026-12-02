import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeaguePicker } from '@/components/league-picker';
import { Roster } from '@/components/roster';
import { PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { leagueNames } from '@/features/league';
import { getTeamCodeOnServer, resetTeamCodeOnServer, toAppTeam, updateTeamOnServer } from '@/lib/api';

export default function ManagerTeam() {
  const { user, updateTeam } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingLeagues, setEditingLeagues] = useState(false);
  const [leagues, setLeagues] = useState<string[]>([]);
  const [error, setError] = useState('');

  const teamId = user?.team.id;
  const userId = user?.serverId;

  useEffect(() => {
    if (!teamId || !userId) return;
    getTeamCodeOnServer(teamId, userId)
      .then((c) => setCode(c.code))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the team code.'));
  }, [teamId, userId]);

  if (!user || !teamId || !userId) return null;

  async function resetCode() {
    if (!confirmReset) return setConfirmReset(true);
    setConfirmReset(false);
    try {
      setCode((await resetTeamCodeOnServer(teamId!, userId!)).code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the code.');
    }
  }

  async function saveLeagues() {
    if (leagues.length === 0) return setError('Choose at least one league.');
    try {
      updateTeam(toAppTeam(await updateTeamOnServer(teamId!, userId!, { leagueIds: leagues })));
      setEditingLeagues(false);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the leagues.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>TEAM</Text>
        <Text style={styles.title}>{user.team.name}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>TEAM CODE</Text>
          <Text style={styles.code}>{code ?? '········'}</Text>
          <Text style={styles.muted}>
            Players, the head coach and the team doctor join with this code. It keeps working until you replace it.
          </Text>
          <Pressable onPress={resetCode} style={styles.secondary}>
            <Text style={styles.secondaryText}>{confirmReset ? 'Tap again: the old code will stop working' : 'Replace code'}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>LEAGUES</Text>
          {editingLeagues ? (
            <>
              <LeaguePicker gender={user.team.gender} selected={leagues} onChange={setLeagues} />
              <PrimaryButton label="Save leagues" onPress={saveLeagues} />
            </>
          ) : (
            <>
              <Text style={styles.value}>{leagueNames(user.team.leagueIds)}</Text>
              <Pressable
                onPress={() => {
                  setLeagues(user.team.leagueIds);
                  setEditingLeagues(true);
                }}
                style={styles.secondary}
              >
                <Text style={styles.secondaryText}>Change leagues</Text>
              </Pressable>
            </>
          )}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.label}>ROSTER</Text>
        <Roster teamId={teamId} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 16 },
  kicker: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 32, fontWeight: '700' },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 18, gap: 10 },
  label: { color: palette.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  code: { color: palette.text, fontSize: 32, fontWeight: '700', letterSpacing: 4 },
  value: { color: palette.text, fontSize: 16, fontWeight: '600' },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19 },
  secondary: { borderColor: palette.border, borderWidth: 1, borderRadius: 12, height: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: palette.text, fontSize: 14, fontWeight: '600' },
  error: { color: palette.error, fontSize: 14 },
});
