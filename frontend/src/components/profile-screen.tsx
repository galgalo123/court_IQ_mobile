import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Avatar, Badge, Card, GhostButton, IconBubble, Reveal, Screen, type IconName, type Tone } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { leagueNames } from '@/features/league';
import { positionLabel } from '@/features/profile';
import { ROLE_LABEL } from '@/features/roles';
import { useProfile } from '@/lib/use-profile';

export function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { profile } = useProfile();
  if (!user) return null;
  const team = user.team;
  const isPlayer = user.role === 'Player';

  return (
    <Screen>
      <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.head}>
        <LinearGradient colors={gradients.brand} style={styles.ring}>
          <View style={styles.ringInner}>
            <Avatar name={user.name} size={96} />
          </View>
        </LinearGradient>
        <Text style={styles.name}>{user.name}</Text>
        <Badge label={ROLE_LABEL[user.role].toUpperCase()} tone="accent" />
      </Animated.View>

      {isPlayer ? (
        <Reveal index={0} style={styles.tiles}>
          <Tile label="POSITION" value={positionLabel(profile?.position)} />
          <Tile label="HEIGHT" value={profile?.height ?? '—'} />
          <Tile label="TEAM" value={profile?.gender === 'women' ? 'Women' : profile?.gender === 'men' ? 'Men' : '—'} />
        </Reveal>
      ) : null}

      <Reveal index={1}>
        <Card padded={false}>
          <Row icon="mail" tone="info" label="Email" value={user.email} />
          <Row icon="shield" tone="accent" label="Team" value={team.name} />
          <Row icon="trophy" tone="warning" label="Leagues" value={leagueNames(team.leagueIds)} />
          <Row icon="location" tone="success" label="Home venue" value={team.homeVenue || '—'} />
          <Row icon="globe" tone="violet" label="City" value={[team.city, team.country].filter(Boolean).join(', ') || '—'} last />
        </Card>
      </Reveal>

      <Reveal index={2}>
        <GhostButton label="Sign out" icon="log-out-outline" tone="error" onPress={signOut} />
      </Reveal>
    </Screen>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function Row({ icon, tone, label, value, last }: { icon: IconName; tone: Tone; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <IconBubble icon={icon} tone={tone} size={36} />
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 10, marginTop: 12, marginBottom: 8 },
  ring: { padding: 3, borderRadius: 60 },
  ringInner: { padding: 4, borderRadius: 56, backgroundColor: palette.background },
  name: { color: palette.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 14, alignItems: 'center', gap: 2 },
  tileValue: { color: palette.text, fontSize: 16, fontWeight: '800' },
  tileLabel: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: palette.border },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  rowValue: { color: palette.text, fontSize: 15, fontWeight: '600' },
});
