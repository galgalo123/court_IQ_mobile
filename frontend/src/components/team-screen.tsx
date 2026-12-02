import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Card, IconBubble, Ionicons, Reveal, Screen } from '@/components/kit';
import { Roster } from '@/components/roster';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { leagueName } from '@/features/league';

// The read-only team page for players, the coach and the doctor.
export function TeamScreen() {
  const { user } = useAuth();
  if (!user) return null;
  const team = user.team;

  return (
    <Screen kicker="MY TEAM" title={team.name} subtitle={[team.homeVenue, team.city].filter(Boolean).join(' Â· ') || undefined}>
      <Reveal index={0} style={styles.badges}>
        {team.leagueIds.map((id) => (
          <Badge key={id} label={leagueName(id).toUpperCase()} tone="accent" icon="trophy" />
        ))}
      </Reveal>
      <Reveal index={1}>
        <Card style={styles.link} onPress={() => router.push('/season')}>
          <IconBubble icon="analytics" tone="violet" />
          <View style={styles.flex}>
            <Text style={styles.linkTitle}>Season stats</Text>
            <Text style={styles.linkBody}>Record, leaders and every player’s averages</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.faint} />
        </Card>
      </Reveal>
      <Roster teamId={team.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flex: { flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  linkTitle: { color: palette.text, fontSize: 16, fontWeight: '800' },
  linkBody: { color: palette.muted, fontSize: 13 },
});
