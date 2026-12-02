import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Card,
  ErrorText,
  GhostButton,
  GradientButton,
  HeroCard,
  IconBubble,
  Ionicons,
  Reveal,
  Screen,
  SectionTitle,
} from '@/components/kit';
import { LeaguePicker } from '@/components/league-picker';
import { Roster } from '@/components/roster';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { leagueName } from '@/features/league';
import { getTeamCodeOnServer, resetTeamCodeOnServer, toAppTeam, updateTeamOnServer } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { shareTeamCode } from '@/lib/share';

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
  const team = user.team;

  async function resetCode() {
    if (!confirmReset) {
      haptics.warning();
      return setConfirmReset(true);
    }
    setConfirmReset(false);
    try {
      setCode((await resetTeamCodeOnServer(teamId!, userId!)).code);
      haptics.success();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the code.');
    }
  }

  async function saveLeagues() {
    if (leagues.length === 0) return setError('Choose at least one league.');
    try {
      updateTeam(toAppTeam(await updateTeamOnServer(teamId!, userId!, { leagueIds: leagues })));
      haptics.success();
      setEditingLeagues(false);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the leagues.');
    }
  }

  return (
    <Screen
      kicker="TEAM"
      title={team.name}
      subtitle={[team.city, team.country].filter(Boolean).join(', ') || undefined}
    >
      <Reveal index={0}>
        <HeroCard colors={gradients.night}>
          <View style={styles.codeTop}>
            <Badge label="TEAM CODE" tone="violet" icon="key" />
            <Text style={styles.codeHint}>Never expires</Text>
          </View>
          <Text style={styles.code}>{code ?? '········'}</Text>
          <Text style={styles.muted}>Players, the head coach and the team doctor join with this code.</Text>
          <View style={styles.codeActions}>
            <GradientButton label="Share" icon="share-social" size="md" style={styles.flex} onPress={() => code && shareTeamCode(team.name, code)} />
            <GhostButton
              label={confirmReset ? 'Tap to confirm' : 'Replace'}
              icon="refresh"
              tone={confirmReset ? 'error' : 'neutral'}
              style={styles.flex}
              onPress={resetCode}
            />
          </View>
          {confirmReset ? <Text style={styles.warn}>The old code will stop working. People already on the team stay.</Text> : null}
        </HeroCard>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <View style={styles.leagueHead}>
            <IconBubble icon="trophy" tone="accent" />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Leagues</Text>
              <Text style={styles.muted}>Games are filed under one of these.</Text>
            </View>
            {!editingLeagues ? (
              <Ionicons
                name="create-outline"
                size={22}
                color={palette.accent}
                onPress={() => {
                  setLeagues(team.leagueIds);
                  setEditingLeagues(true);
                }}
              />
            ) : null}
          </View>
          {editingLeagues ? (
            <>
              <LeaguePicker gender={team.gender} selected={leagues} onChange={setLeagues} />
              <View style={styles.codeActions}>
                <GhostButton label="Cancel" style={styles.flex} onPress={() => setEditingLeagues(false)} />
                <GradientButton label="Save" icon="checkmark" size="md" style={styles.flex} onPress={saveLeagues} />
              </View>
            </>
          ) : (
            <View style={styles.badges}>
              {team.leagueIds.map((id) => (
                <Badge key={id} label={leagueName(id).toUpperCase()} tone="accent" />
              ))}
            </View>
          )}
        </Card>
      </Reveal>

      <ErrorText>{error}</ErrorText>

      <SectionTitle title="Roster" />
      <Roster teamId={teamId} editable />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  codeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  codeHint: { color: palette.muted, fontSize: 12, fontWeight: '600' },
  code: { color: palette.text, fontSize: 40, fontWeight: '900', letterSpacing: 6, fontVariant: ['tabular-nums'], marginVertical: 4 },
  codeActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  warn: { color: palette.error, fontSize: 12, lineHeight: 17 },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19 },
  leagueHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { color: palette.text, fontSize: 17, fontWeight: '800' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
