import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EditablePhoto } from '@/components/editable-photo';
import { PhoneField, phoneDigits, type PhoneValue } from '@/components/phone-field';
import { DEFAULT_COUNTRY } from '@/features/phone';
import { ResetPasswordButton } from '@/components/password-tools';
import { ErrorText, GhostButton, GradientButton, IconButton, PressableScale } from '@/components/kit';
import { Field } from '@/components/ui';
import { palette } from '@/constants/palette';
import { usePhotos } from '@/contexts/photos-context';
import { POSITIONS } from '@/features/profile';
import {
  addRosterPlayerOnServer,
  removeRosterPlayerOnServer,
  updateRosterPlayerOnServer,
  type RosterPlayer,
} from '@/lib/api';
import { haptics } from '@/lib/haptics';

type Props = {
  visible: boolean;
  player: RosterPlayer | null; // null to add a new player
  teamId: string;
  userId: number;
  onClose: () => void;
  onSaved: () => void;
};

// Sheet for the manager to add, edit or remove a roster player.
export function RosterEditor(props: Props) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="pageSheet">
      {props.visible ? <EditorForm {...props} /> : null}
    </Modal>
  );
}

function EditorForm({ player, teamId, userId, onClose, onSaved }: Props) {
  const [name, setName] = useState(player?.name ?? '');
  const [position, setPosition] = useState<string | null>(player?.position ?? null);
  const [jersey, setJersey] = useState(player?.jersey?.toString() ?? '');
  const [phone, setPhone] = useState<PhoneValue>({ country: DEFAULT_COUNTRY, local: '' });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const photos = usePhotos();

  async function run(action: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await action();
      haptics.success();
      onSaved();
      onClose();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!name.trim()) {
      haptics.warning();
      return setError("Enter the player's name.");
    }
    const number = jersey.trim() === '' ? null : Number(jersey);
    if (number !== null && (!Number.isInteger(number) || number < 0 || number > 99)) {
      haptics.warning();
      return setError('Jersey numbers go from 0 to 99.');
    }
    const input = { name: name.trim(), position, jersey: number, phone: phone.local.trim() ? phoneDigits(phone) : null };
    run(() => (player ? updateRosterPlayerOnServer(player.id, userId, input) : addRosterPlayerOnServer(teamId, userId, input)));
  }

  function remove() {
    if (!player) return;
    if (!confirmRemove) {
      haptics.warning();
      return setConfirmRemove(true);
    }
    run(() => removeRosterPlayerOnServer(player.id, userId));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.grabber} />
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>{player ? 'EDIT PLAYER' : 'NEW PLAYER'}</Text>
          <Text style={styles.title}>{player ? player.name : 'Add to roster'}</Text>
        </View>
        <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {player ? (
            <View style={styles.photo}>
              <EditablePhoto owner="roster" id={player.id} name={player.name} uri={photos.roster(player.id)} size={88} label={`Photo of ${player.name}`} />
              <Text style={styles.hint}>
                {player.hasAccount ? 'Players can also change their photo from their own profile.' : 'Tap to add a photo until they join the app.'}
              </Text>
            </View>
          ) : null}
          {player?.userId ? <ResetPasswordButton teamId={teamId} userId={player.userId} name={player.name} /> : null}
          <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} placeholder="e.g. Brian Oduor" />

          <Text style={styles.label}>Position</Text>
          <View style={styles.positions}>
            {POSITIONS.map((p) => {
              const on = position === p.value;
              return (
                <PressableScale
                  key={p.value}
                  haptic="select"
                  onPress={() => setPosition(on ? null : p.value)}
                  style={[styles.pos, on && styles.posOn]}
                >
                  <Text style={[styles.posShort, on && styles.posShortOn]}>{p.short}</Text>
                </PressableScale>
              );
            })}
          </View>

          <Field label="Usual jersey number" icon="shirt-outline" value={jersey} onChangeText={setJersey} keyboardType="number-pad" maxLength={2} placeholder="e.g. 23" />

          {!player?.hasAccount ? (
            <>
              <PhoneField
                label={player?.hasPhone ? 'Phone number (leave blank to keep the saved one)' : 'Phone number (optional)'}
                value={phone}
                onChange={setPhone}
              />
              <Text style={styles.hint}>
                When this player joins with the team code using this number, their account is linked to these stats.
              </Text>
            </>
          ) : (
            <Text style={styles.hint}>This player has joined the app, so their stats appear on their own account.</Text>
          )}

          <ErrorText>{error}</ErrorText>
          <GradientButton label={player ? 'Save changes' : 'Add player'} icon={player ? 'checkmark' : 'add'} onPress={save} loading={busy} />

          {player ? (
            <GhostButton
              label={confirmRemove ? 'Tap again to remove from roster' : 'Remove from roster'}
              icon="person-remove-outline"
              tone="error"
              onPress={remove}
              disabled={busy}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: palette.background },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: palette.borderStrong, marginTop: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  kicker: { color: palette.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
  photo: { alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { color: palette.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  content: { padding: 20, gap: 14, paddingBottom: 60 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  hint: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: -4 },
  positions: { flexDirection: 'row', gap: 8 },
  pos: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center' },
  posOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  posShort: { color: palette.text, fontSize: 17, fontWeight: '900' },
  posShortOn: { color: palette.accent },
});
