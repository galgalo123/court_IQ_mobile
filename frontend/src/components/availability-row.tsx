import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { InjuryEditor } from '@/components/injury-editor';
import { Badge, Card, Ionicons } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { formatDate, relativeDays, STATUS_INFO } from '@/features/medical';
import type { Availability, Injury } from '@/lib/api';

// One player's availability: jersey, name, status, and (for staff) what's injured and when they're back.
export function AvailabilityRow({ player, onPress }: { player: Availability; onPress?: () => void }) {
  const info = STATUS_INFO[player.status];
  const injured = player.status !== 'AVAILABLE';
  return (
    <Card style={styles.row} onPress={onPress}>
      <View style={[styles.jersey, injured && { backgroundColor: palette.raised }]}>
        <Text style={[styles.jerseyText, injured && { color: palette.muted }]}>{player.jersey ?? '–'}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>
          {player.name}
        </Text>
        {injured ? (
          <Text style={styles.meta} numberOfLines={1}>
            {player.bodyPart ? `${player.bodyPart} · ` : ''}
            {player.expectedReturn ? `back ${formatDate(player.expectedReturn)} (${relativeDays(player.expectedReturn)})` : 'return date not set'}
          </Text>
        ) : (
          <Text style={styles.meta}>Fit to play</Text>
        )}
      </View>
      <Badge label={info.label.toUpperCase()} tone={info.tone} />
      {onPress ? <Ionicons name="chevron-forward" size={18} color={palette.faint} /> : null}
    </Card>
  );
}

// Opens the injury form for a player: their open injury if they have one, otherwise a new one.
export function useInjuryEditor(injuries: Injury[] | null, onSaved: () => void) {
  const { user } = useAuth();
  const [target, setTarget] = useState<{ player: Availability; injury: Injury | null } | null>(null);

  function open(player: Availability) {
    const injury = injuries?.find((i) => i.rosterPlayerId === player.rosterPlayerId && i.status !== 'CLEARED') ?? null;
    setTarget({ player, injury });
  }

  const editor = user ? (
    <InjuryEditor
      visible={target !== null}
      player={target ? { rosterPlayerId: target.player.rosterPlayerId, name: target.player.name, jersey: target.player.jersey } : null}
      injury={target?.injury ?? null}
      teamId={user.team.id}
      userId={user.serverId}
      onClose={() => setTarget(null)}
      onSaved={onSaved}
    />
  ) : null;

  return { open, editor };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  jersey: { width: 46, height: 46, borderRadius: 14, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  jerseyText: { color: palette.accent, fontSize: 19, fontWeight: '900' },
  text: { flex: 1, gap: 2 },
  name: { color: palette.text, fontSize: 16, fontWeight: '800' },
  meta: { color: palette.muted, fontSize: 13 },
});
