import { StyleSheet } from 'react-native';

import { Badge, Reveal, Screen } from '@/components/kit';
import { Roster } from '@/components/roster';
import { useAuth } from '@/contexts/auth-context';
import { leagueName } from '@/features/league';

// The read-only team page for players, the coach and the doctor.
export function TeamScreen() {
  const { user } = useAuth();
  if (!user) return null;
  const team = user.team;

  return (
    <Screen kicker="MY TEAM" title={team.name} subtitle={[team.homeVenue, team.city].filter(Boolean).join(' · ') || undefined}>
      <Reveal index={0} style={styles.badges}>
        {team.leagueIds.map((id) => (
          <Badge key={id} label={leagueName(id).toUpperCase()} tone="accent" icon="trophy" />
        ))}
      </Reveal>
      <Roster teamId={team.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
