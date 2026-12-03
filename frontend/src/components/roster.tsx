import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, Card, EmptyState, ErrorText, GhostButton, GradientButton, Ionicons, Reveal, SectionTitle, type Tone } from '@/components/kit';
import { ResetPasswordButton } from '@/components/password-tools';
import { RosterEditor } from '@/components/roster-editor';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { STATUS_INFO } from '@/features/medical';
import { positionLabel, positionShort } from '@/features/profile';
import { APP_ROLE, ROLE_LABEL } from '@/features/roles';
import { approveMemberOnServer, getTeamMembersOnServer, removeMemberOnServer, type MemberResult, type RosterPlayer } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useAvailability } from '@/lib/use-medical';
import { useRoster } from '@/lib/use-roster';

const ROLE_TONE: Record<string, Tone> = { MANAGER: 'accent', COACH: 'violet', MEDICAL: 'info' };

function roleLabel(serverRole: string) {
  const role = APP_ROLE[serverRole];
  return role ? ROLE_LABEL[role] : serverRole;
}

// Staff from the team's accounts, then the playing roster. With `editable`, the manager can add and edit players.
export function Roster({ teamId, editable = false }: { teamId?: string; editable?: boolean }) {
  const { user } = useAuth();
  const photos = usePhotos();
  const [members, setMembers] = useState<MemberResult[] | null>(null);
  const [memberError, setMemberError] = useState('');
  const { roster, error: rosterError, reload } = useRoster();
  const { availability } = useAvailability();
  const statusOf = (id: number) => availability?.find((a) => a.rosterPlayerId === id);
  const [editing, setEditing] = useState<RosterPlayer | null>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  const loadMembers = useCallback(() => {
    if (!teamId) return;
    getTeamMembersOnServer(teamId)
      .then((list) => {
        setMembers(list);
        setMemberError('');
      })
      .catch((e) => setMemberError(e instanceof Error ? e.message : 'Could not load the staff.'));
  }, [teamId]);
  useFocusEffect(loadMembers);

  if (!teamId || !user) return null;
  const staff = (members ?? []).filter((m) => m.role !== 'PLAYER' && m.approved);
  const waiting = editable ? (members ?? []).filter((m) => !m.approved) : [];

  function openEditor(player: RosterPlayer | null) {
    setEditing(player);
    setOpen(true);
  }

  return (
    <View style={styles.list}>
      <ErrorText>{memberError || rosterError}</ErrorText>

      {waiting.length > 0 ? (
        <>
          <SectionTitle title={`Waiting for approval · ${waiting.length}`} />
          {waiting.map((m) => (
            <WaitingRow key={m.userId} teamId={teamId} member={m} photo={photos.user(m.userId)} onDone={loadMembers} />
          ))}
        </>
      ) : null}

      <SectionTitle title={`Staff · ${staff.length}`} />
      {members === null && !memberError ? <ActivityIndicator color={palette.accent} /> : null}
      {staff.map((m, i) => {
        // The manager can reset anyone else's password; the head coach can reset the manager's.
        const canReset = m.userId !== user.serverId && (user.role === 'Manager' || (user.role === 'Coach' && m.manager));
        return (
          <Reveal key={m.userId} index={i}>
            <Card style={styles.staffCard} onPress={canReset ? () => setExpanded(expanded === m.userId ? null : m.userId) : undefined}>
              <View style={styles.row}>
                <Avatar name={m.name} size={46} uri={photos.user(m.userId)} />
                <View style={styles.text}>
                  <Text style={styles.name} numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text style={styles.meta}>{roleLabel(m.role)}</Text>
                </View>
                <Badge label={roleLabel(m.role).toUpperCase()} tone={ROLE_TONE[m.role] ?? 'neutral'} />
              </View>
              {canReset && expanded === m.userId ? (
                <View style={styles.resetWrap}>
                  <ResetPasswordButton teamId={teamId} userId={m.userId} name={m.name} />
                </View>
              ) : null}
            </Card>
          </Reveal>
        );
      })}

      <View style={styles.playersHead}>
        <SectionTitle title={`Players · ${roster?.length ?? 0}`} />
        {editable ? <GradientButton label="Add player" icon="person-add" size="md" onPress={() => openEditor(null)} /> : null}
      </View>
      {roster === null && !rosterError ? <ActivityIndicator color={palette.accent} /> : null}
      {roster && roster.length === 0 ? (
        <EmptyState
          icon="people"
          title="No players yet"
          body={editable ? 'Add your players here, or share the team code so they can join themselves.' : 'Players appear here once the manager adds them.'}
        />
      ) : null}
      {roster?.map((p, i) => (
        <Reveal key={p.id} index={staff.length + i}>
          <Card style={styles.row} onPress={editable ? () => openEditor(p) : undefined}>
            {photos.roster(p.id) ? (
              <View>
                <Avatar name={p.name} size={46} uri={photos.roster(p.id)} />
                {p.jersey !== null ? (
                  <View style={styles.jerseyBadge}>
                    <Text style={styles.jerseyBadgeText}>{p.jersey}</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.jersey}>
                <Text style={styles.jerseyText}>{p.jersey ?? '–'}</Text>
              </View>
            )}
            <View style={styles.text}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {p.position ? positionLabel(p.position) : 'No position set'}
              </Text>
            </View>
            {(() => {
              const a = statusOf(p.id);
              if (!a || a.status === 'AVAILABLE') return p.position ? <Badge label={positionShort(p.position)} tone="accent" /> : null;
              const info = STATUS_INFO[a.status];
              return <Badge label={info.label.toUpperCase()} tone={info.tone} icon="medkit" />;
            })()}
            {p.hasAccount ? (
              <Ionicons name="checkmark-circle" size={20} color={palette.success} accessibilityLabel="Has joined the app" />
            ) : (
              <Ionicons name="time-outline" size={20} color={palette.faint} accessibilityLabel="Has not joined yet" />
            )}
          </Card>
        </Reveal>
      ))}
      {roster && roster.length > 0 ? (
        <View style={styles.legend}>
          <Ionicons name="checkmark-circle" size={14} color={palette.success} />
          <Text style={styles.legendText}>Joined the app</Text>
          <Ionicons name="time-outline" size={14} color={palette.faint} />
          <Text style={styles.legendText}>Not joined yet</Text>
        </View>
      ) : null}

      {editable ? (
        <RosterEditor
          visible={open}
          player={editing}
          teamId={teamId}
          userId={user.serverId}
          onClose={() => setOpen(false)}
          onSaved={reload}
        />
      ) : null}
    </View>
  );
}

// A coach or doctor who joined with the team code. Nothing private is shown to them until approved.
function WaitingRow({ teamId, member, photo, onDone }: { teamId: string; member: MemberResult; photo: string | null; onDone: () => void }) {
  const [busy, setBusy] = useState<'approve' | 'decline' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  async function act(kind: 'approve' | 'decline') {
    if (kind === 'decline' && !confirming) {
      haptics.warning();
      return setConfirming(true);
    }
    setBusy(kind);
    setError('');
    try {
      if (kind === 'approve') await approveMemberOnServer(teamId, member.userId);
      else await removeMemberOnServer(teamId, member.userId);
      haptics.success();
      onDone();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setBusy(null);
    }
  }

  return (
    <Card style={styles.waiting}>
      <View style={styles.row}>
        <Avatar name={member.name} size={46} uri={photo} />
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={1}>
            {member.name}
          </Text>
          <Text style={styles.meta}>Joined as {roleLabel(member.role).toLowerCase()} · not approved</Text>
        </View>
        <Badge label="NEW" tone="warning" dot />
      </View>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <GhostButton
            label={confirming ? 'Tap again to decline' : 'Decline'}
            icon="close"
            tone="error"
            onPress={() => act('decline')}
            disabled={busy !== null}
          />
        </View>
        <View style={styles.flex}>
          <GradientButton label="Approve" icon="checkmark" size="md" onPress={() => act('approve')} loading={busy === 'approve'} disabled={busy !== null} />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  waiting: { gap: 10, padding: 12, borderColor: palette.warning, borderWidth: 1 },
  actions: { flexDirection: 'row', gap: 10 },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  staffCard: { padding: 0, gap: 0 },
  resetWrap: { paddingHorizontal: 12, paddingBottom: 12 },
  text: { flex: 1, gap: 2 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800' },
  meta: { color: palette.muted, fontSize: 13 },
  playersHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  jersey: { width: 46, height: 46, borderRadius: 14, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  jerseyText: { color: palette.accent, fontSize: 19, fontWeight: '900' },
  jerseyBadge: { position: 'absolute', right: -6, bottom: -4, minWidth: 22, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: palette.surface },
  jerseyBadgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', marginTop: 4 },
  legendText: { color: palette.muted, fontSize: 12, marginRight: 10 },
});
