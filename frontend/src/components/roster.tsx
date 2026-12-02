import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, Card, EmptyState, ErrorText, Reveal, SectionTitle, type Tone } from '@/components/kit';
import { palette } from '@/constants/palette';
import { positionLabel } from '@/features/profile';
import { APP_ROLE, ROLE_LABEL } from '@/features/roles';
import { getTeamMembersOnServer, type MemberResult } from '@/lib/api';

const ROLE_TONE: Record<string, Tone> = { MANAGER: 'accent', COACH: 'violet', MEDICAL: 'info', PLAYER: 'neutral' };

function roleLabel(serverRole: string) {
  const role = APP_ROLE[serverRole];
  return role ? ROLE_LABEL[role] : serverRole;
}

// Everyone on the team from the server: staff first, then players.
export function Roster({ teamId }: { teamId?: string }) {
  const [members, setMembers] = useState<MemberResult[] | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!teamId) return;
      getTeamMembersOnServer(Number(teamId))
        .then((list) => {
          setMembers(list);
          setError('');
        })
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the roster.'));
    }, [teamId]),
  );

  if (!teamId) return null;
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!members) return <ActivityIndicator color={palette.accent} />;

  const staff = members.filter((m) => m.role !== 'PLAYER');
  const players = members.filter((m) => m.role === 'PLAYER');

  return (
    <View style={styles.list}>
      <SectionTitle title={`Staff · ${staff.length}`} />
      {staff.map((m, i) => (
        <Reveal key={m.userId} index={i}>
          <MemberRow member={m} />
        </Reveal>
      ))}

      <SectionTitle title={`Players · ${players.length}`} />
      {players.length === 0 ? (
        <EmptyState icon="people" title="No players yet" body="Share the team code and players appear here as they join." />
      ) : (
        players.map((m, i) => (
          <Reveal key={m.userId} index={staff.length + i}>
            <MemberRow member={m} />
          </Reveal>
        ))
      )}
    </View>
  );
}

function MemberRow({ member }: { member: MemberResult }) {
  const isPlayer = member.role === 'PLAYER';
  return (
    <Card style={styles.row}>
      <Avatar name={member.name} size={46} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {member.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {isPlayer ? `${positionLabel(member.position)} · ${member.height ?? '—'}` : roleLabel(member.role)}
        </Text>
      </View>
      <Badge label={isPlayer ? 'PLAYER' : roleLabel(member.role).toUpperCase()} tone={ROLE_TONE[member.role] ?? 'neutral'} />
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  text: { flex: 1, gap: 2 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800' },
  meta: { color: palette.muted, fontSize: 13 },
});
