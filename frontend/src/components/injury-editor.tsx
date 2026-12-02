import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateTimePicker } from '@/components/date-time-picker';
import { Badge, Card, ErrorText, GhostButton, GradientButton, IconButton, Ionicons, PressableScale, Segmented } from '@/components/kit';
import { Choice } from '@/components/options';
import { palette } from '@/constants/palette';
import {
  addTimeOut,
  BODY_PARTS,
  formatDate,
  fromDateString,
  relativeDays,
  SEVERITIES,
  STATUS_INFO,
  toDateString,
  UNITS,
} from '@/features/medical';
import {
  clearInjuryOnServer,
  createInjuryOnServer,
  updateInjuryOnServer,
  type Injury,
  type InjuryStatus,
  type OutUnit,
  type Severity,
} from '@/lib/api';
import { haptics } from '@/lib/haptics';

type OpenStatus = Exclude<InjuryStatus, 'CLEARED'>;

type Props = {
  visible: boolean;
  player: { rosterPlayerId: number; name: string; jersey: number | null } | null;
  injury: Injury | null; // an open injury to edit, or null to record a new one
  teamId: string;
  userId: number;
  onClose: () => void;
  onSaved: () => void;
};

// The team doctor's form: record a new injury, update its progress, or clear the player to return.
export function InjuryEditor(props: Props) {
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} presentationStyle="pageSheet">
      {props.visible && props.player ? <Form {...props} player={props.player} /> : null}
    </Modal>
  );
}

function Form({ player, injury, teamId, userId, onClose, onSaved }: Props & { player: NonNullable<Props['player']> }) {
  const known = injury && BODY_PARTS.includes(injury.bodyPart);
  const [bodyPart, setBodyPart] = useState(injury ? (known ? injury.bodyPart : 'Other') : '');
  const [otherPart, setOtherPart] = useState(injury && !known ? injury.bodyPart : '');
  const [diagnosis, setDiagnosis] = useState(injury?.diagnosis ?? '');
  const [severity, setSeverity] = useState<Severity>(injury?.severity ?? 'MODERATE');
  const [status, setStatus] = useState<OpenStatus>(injury && injury.status !== 'CLEARED' ? injury.status : 'OUT');
  const [injuredOn, setInjuredOn] = useState(injury?.injuredOn ?? toDateString(new Date()));
  const [amount, setAmount] = useState(injury?.expectedOut?.toString() ?? '');
  const [unit, setUnit] = useState<OutUnit>(injury?.expectedOutUnit ?? 'WEEKS');
  const [followUpOn, setFollowUpOn] = useState<string | null>(injury?.followUpOn ?? null);
  const [treatment, setTreatment] = useState(injury?.treatment ?? '');
  const [doctorNotes, setDoctorNotes] = useState(injury?.doctorNotes ?? '');
  const [playerNote, setPlayerNote] = useState(injury?.playerNote ?? '');
  const [picker, setPicker] = useState<'injured' | 'followUp' | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const out = Number(amount);
  const validAmount = amount !== '' && Number.isInteger(out) && out >= 1 && out <= 365;
  const expectedBack = validAmount ? addTimeOut(injuredOn, out, unit) : null;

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
    const part = bodyPart === 'Other' ? otherPart.trim() : bodyPart;
    if (!part) {
      haptics.warning();
      return setError('Choose the injured body part.');
    }
    if (amount !== '' && !validAmount) {
      haptics.warning();
      return setError('Expected time out must be a whole number from 1 to 365.');
    }
    const input = {
      rosterPlayerId: player.rosterPlayerId,
      bodyPart: part,
      diagnosis: diagnosis.trim(),
      severity,
      status,
      injuredOn,
      expectedOut: validAmount ? out : null,
      expectedOutUnit: validAmount ? unit : null,
      treatment: treatment.trim(),
      doctorNotes: doctorNotes.trim(),
      playerNote: playerNote.trim(),
      followUpOn,
    };
    run(() => (injury ? updateInjuryOnServer(injury.id, userId, input) : createInjuryOnServer(teamId, userId, input)));
  }

  function clear() {
    if (!injury) return;
    if (!confirmClear) {
      haptics.warning();
      return setConfirmClear(true);
    }
    run(() => clearInjuryOnServer(injury.id, userId, playerNote.trim() || undefined));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.grabber} />
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.kicker}>{injury ? 'UPDATE INJURY' : 'RECORD INJURY'}</Text>
          <Text style={styles.title} numberOfLines={1}>
            {player.jersey !== null ? `#${player.jersey} ` : ''}
            {player.name}
          </Text>
        </View>
        <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Availability</Text>
          <Segmented<OpenStatus>
            value={status}
            onChange={setStatus}
            options={[
              { value: 'OUT', label: 'Out' },
              { value: 'RECOVERING', label: 'Recovering' },
              { value: 'RESTRICTED', label: 'Restricted' },
            ]}
          />
          <Text style={styles.hint}>{STATUS_INFO[status].body}</Text>

          <Text style={styles.label}>Body part</Text>
          <View style={styles.row}>
            {BODY_PARTS.map((part) => (
              <Choice key={part} label={part} selected={bodyPart === part} onPress={() => setBodyPart(part)} />
            ))}
          </View>
          {bodyPart === 'Other' ? (
            <Animated.View entering={FadeIn}>
              <Note label="Which body part?" value={otherPart} onChange={setOtherPart} lines={1} />
            </Animated.View>
          ) : null}

          <Text style={styles.label}>Severity</Text>
          <View style={styles.row}>
            {SEVERITIES.map((s) => (
              <Choice key={s.value} label={s.label} selected={severity === s.value} onPress={() => setSeverity(s.value)} />
            ))}
          </View>

          <Note label="Diagnosis" value={diagnosis} onChange={setDiagnosis} placeholder="e.g. Grade 2 lateral ankle sprain" />

          <DateRow
            label="Injured on"
            value={injuredOn}
            open={picker === 'injured'}
            onToggle={() => setPicker(picker === 'injured' ? null : 'injured')}
            onChange={(d) => setInjuredOn(d > toDateString(new Date()) ? toDateString(new Date()) : d)}
          />

          <Text style={styles.label}>Expected time out</Text>
          <View style={styles.outRow}>
            <TextInput
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 3))}
              keyboardType="number-pad"
              placeholder="–"
              placeholderTextColor={palette.faint}
              selectionColor={palette.accent}
              style={styles.amount}
              accessibilityLabel="Expected time out"
            />
            <View style={styles.flex}>
              <Segmented<OutUnit> value={unit} onChange={setUnit} options={UNITS} />
            </View>
          </View>
          {expectedBack ? (
            <Card style={styles.backCard}>
              <Ionicons name="calendar" size={18} color={palette.success} />
              <Text style={styles.backText}>
                Expected back {formatDate(expectedBack)} ({relativeDays(expectedBack)})
              </Text>
            </Card>
          ) : (
            <Text style={styles.hint}>Leave blank if you can’t estimate it yet.</Text>
          )}

          <DateRow
            label="Follow-up appointment (optional)"
            value={followUpOn}
            open={picker === 'followUp'}
            onToggle={() => setPicker(picker === 'followUp' ? null : 'followUp')}
            onChange={setFollowUpOn}
            onClear={() => setFollowUpOn(null)}
          />

          <View style={styles.privateHead}>
            <Ionicons name="lock-closed" size={14} color={palette.muted} />
            <Text style={styles.privateText}>Only you, the team doctor, can see these</Text>
          </View>
          <Note label="Treatment" value={treatment} onChange={setTreatment} placeholder="e.g. RICE, physio twice a week" />
          <Note label="Doctor’s notes" value={doctorNotes} onChange={setDoctorNotes} />

          <View style={styles.privateHead}>
            <Ionicons name="eye" size={14} color={palette.accent} />
            <Text style={[styles.privateText, { color: palette.accent }]}>Shared with the player</Text>
          </View>
          <Note
            label="Recovery note for the player"
            value={playerNote}
            onChange={setPlayerNote}
            placeholder="e.g. Ice twice a day, light jogging from next week"
          />

          <ErrorText>{error}</ErrorText>
          <GradientButton label={injury ? 'Save update' : 'Record injury'} icon="medkit" onPress={save} loading={busy} />

          {injury ? (
            <GhostButton
              label={confirmClear ? 'Tap again: clear to return to play' : 'Clear to return'}
              icon="checkmark-circle"
              tone="success"
              onPress={clear}
              disabled={busy}
            />
          ) : null}
          {injury ? (
            <View style={styles.audit}>
              <Badge label={`LAST UPDATED ${new Date(injury.updatedAt).toLocaleDateString()}`} tone="neutral" icon="time" />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Note({
  label,
  value,
  onChange,
  placeholder,
  lines = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  lines?: number;
}) {
  return (
    <View style={styles.note}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={palette.faint}
        selectionColor={palette.accent}
        multiline={lines > 1}
        style={[styles.noteInput, { minHeight: lines > 1 ? 88 : 52 }]}
      />
    </View>
  );
}

function DateRow({
  label,
  value,
  open,
  onToggle,
  onChange,
  onClear,
}: {
  label: string;
  value: string | null;
  open: boolean;
  onToggle: () => void;
  onChange: (d: string) => void;
  onClear?: () => void;
}) {
  return (
    <View style={styles.note}>
      <Text style={styles.label}>{label}</Text>
      <PressableScale onPress={onToggle} style={styles.dateBtn}>
        <Ionicons name="calendar-outline" size={18} color={palette.accent} />
        <Text style={styles.dateText}>{value ? formatDate(value) : 'Not set'}</Text>
        {value && onClear ? (
          <Ionicons name="close-circle" size={20} color={palette.faint} onPress={onClear} accessibilityLabel="Remove date" />
        ) : (
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={palette.muted} />
        )}
      </PressableScale>
      {open ? (
        <Animated.View entering={FadeIn}>
          <DateTimePicker
            withTime={false}
            value={value ? fromDateString(value) : new Date()}
            onChange={(d) => onChange(toDateString(d))}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: palette.background },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: palette.borderStrong, marginTop: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 12 },
  kicker: { color: palette.info, fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
  title: { color: palette.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  content: { padding: 20, gap: 14, paddingBottom: 60 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  hint: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: -4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { gap: 8 },
  noteInput: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1.5, borderRadius: 16, color: palette.text, fontSize: 15, padding: 14, textAlignVertical: 'top' },
  outRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  amount: { width: 72, height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface, color: palette.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  backCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: palette.successSoft, borderColor: 'transparent' },
  backText: { color: palette.success, fontSize: 14, fontWeight: '800', flex: 1 },
  dateBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1.5, borderRadius: 16, height: 52, paddingHorizontal: 14 },
  dateText: { flex: 1, color: palette.text, fontSize: 15, fontWeight: '700' },
  privateHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  privateText: { color: palette.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  audit: { alignItems: 'center' },
});
