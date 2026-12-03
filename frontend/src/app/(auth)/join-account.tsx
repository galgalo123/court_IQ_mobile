import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ErrorText, Ionicons, PressableScale, type IconName } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { Choice } from '@/components/options';
import { Field, PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { onboarding } from '@/features/onboarding';
import { DateOfBirthField, dobToIso, EMPTY_DOB, type Dob } from '@/components/date-of-birth-field';
import { PhoneField, phoneDigits, type PhoneValue } from '@/components/phone-field';
import { DEFAULT_COUNTRY, isValidPhone } from '@/features/phone';
import { APP_ROLE, JOIN_ROLES, ROLE_COPY, ROLE_LABEL, SERVER_ROLE, type Role } from '@/features/roles';
import { joinWithCodeOnServer, toAppTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

const POSITIONS = [
  { value: 'POINT_GUARD', label: 'PG', full: 'Point guard' },
  { value: 'SHOOTING_GUARD', label: 'SG', full: 'Shooting guard' },
  { value: 'SMALL_FORWARD', label: 'SF', full: 'Small forward' },
  { value: 'POWER_FORWARD', label: 'PF', full: 'Power forward' },
  { value: 'CENTRE', label: 'C', full: 'Centre' },
];

const ROLE_ICON: Record<Role, IconName> = {
  Manager: 'clipboard',
  Player: 'basketball',
  Coach: 'megaphone',
  Medical: 'medkit',
};

export default function JoinAccount() {
  const { signIn } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState<PhoneValue>({ country: DEFAULT_COUNTRY, local: '' });
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<Role>('Player');
  const [gender, setGender] = useState<'men' | 'women' | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [feet, setFeet] = useState('');
  const [inches, setInches] = useState('');
  const [dob, setDob] = useState<Dob>(EMPTY_DOB);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function fail(message: string) {
    haptics.warning();
    setError(message);
  }

  async function join() {
    const code = onboarding.join.code;
    if (!code) return fail('Enter the team code first, from the join screen.');
    if (!name.trim()) return fail('Enter your name.');
    if (!email.includes('@')) return fail('Enter a valid email address.');
    if (!isValidPhone(phoneDigits(phone))) return fail(`Enter a valid phone number, for example ${phone.country.example}.`);
    if (password.length < 8) return fail('Password must be at least 8 characters.');
    if (password !== confirm) return fail('Passwords do not match.');

    let heightInches: number | undefined;
    if (role === 'Player') {
      if (!gender) return fail('Choose men or women.');
      if (!position) return fail('Choose your position.');
      const ft = Number(feet);
      const inch = inches === '' ? 0 : Number(inches);
      if (!Number.isInteger(ft) || ft < 4 || ft > 8) return fail('Enter a height between 4 and 8 feet.');
      if (!Number.isInteger(inch) || inch < 0 || inch > 11) return fail('Inches must be between 0 and 11.');
      if (dobToIso(dob) === null) return fail('Choose the day, month and year you were born, or clear the date.');
      heightInches = ft * 12 + inch;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await joinWithCodeOnServer({
        code,
        name: name.trim(),
        email: email.trim(),
        phone: phoneDigits(phone),
        password,
        role: SERVER_ROLE[role],
        ...(role === 'Player'
          ? { gender: gender ?? undefined, position: position ?? undefined, heightInches, dateOfBirth: dobToIso(dob) || undefined }
          : {}),
      });

      onboarding.join = {};
      haptics.success();
      signIn(
        {
          name: result.name,
          email: result.email,
          role: APP_ROLE[result.role] ?? 'Player',
          serverId: result.userId,
          approved: result.approved,
          team: toAppTeam(result.team),
        },
        result.token,
      );
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not join the team.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OnboardingScreen
      step={2}
      total={2}
      label="YOUR DETAILS"
      title="Who are you?"
      footer={<PrimaryButton label="Join team" icon="checkmark" onPress={join} loading={submitting} />}
    >
      <Text style={styles.label}>I’m joining as</Text>
      <View style={styles.roles}>
        {JOIN_ROLES.map((item) => {
          const on = role === item;
          return (
            <PressableScale key={item} haptic="select" onPress={() => setRole(item)} style={[styles.role, on && styles.roleOn]}>
              <Ionicons name={ROLE_ICON[item]} size={24} color={on ? palette.accent : palette.muted} />
              <Text style={[styles.roleText, on && styles.roleTextOn]}>{ROLE_LABEL[item]}</Text>
            </PressableScale>
          );
        })}
      </View>
      <Text style={styles.hint}>{ROLE_COPY[role]}</Text>

      <Field label="Full name" icon="person-outline" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
      <PhoneField label="Phone number" value={phone} onChange={setPhone} />
      <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" placeholder="At least 8 characters" />
      <Field label="Confirm password" icon="shield-checkmark-outline" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" />

      {role === 'Player' ? (
        <Animated.View entering={FadeIn.duration(300)} style={styles.player}>
          <Text style={styles.section}>Playing details</Text>

          <Text style={styles.label}>Team</Text>
          <View style={styles.row}>
            {(['men', 'women'] as const).map((g) => (
              <Choice key={g} label={g === 'men' ? 'Men' : 'Women'} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </View>

          <Text style={styles.label}>Position</Text>
          <View style={styles.positions}>
            {POSITIONS.map((p) => {
              const on = position === p.value;
              return (
                <PressableScale key={p.value} haptic="select" onPress={() => setPosition(p.value)} style={[styles.pos, on && styles.posOn]}>
                  <Text style={[styles.posShort, on && styles.posShortOn]}>{p.label}</Text>
                  <Text style={styles.posFull} numberOfLines={1}>
                    {p.full}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          <View style={styles.row}>
            <View style={styles.half}>
              <Field label="Height (feet)" value={feet} onChangeText={setFeet} keyboardType="number-pad" maxLength={1} placeholder="6" />
            </View>
            <View style={styles.half}>
              <Field label="Inches" value={inches} onChangeText={setInches} keyboardType="number-pad" maxLength={2} placeholder="2" />
            </View>
          </View>
          <DateOfBirthField label="Date of birth (optional)" value={dob} onChange={setDob} />
        </Animated.View>
      ) : (
        <Text style={styles.hint}>Your team manager approves coaches and team doctors before they can see the team.</Text>
      )}

      <ErrorText>{error}</ErrorText>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  hint: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: -6 },
  section: { color: palette.text, fontSize: 19, fontWeight: '800', marginTop: 6 },
  roles: { flexDirection: 'row', gap: 10 },
  role: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: 16, borderRadius: 18, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface },
  roleOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  roleText: { color: palette.muted, fontSize: 13, fontWeight: '800' },
  roleTextOn: { color: palette.accent },
  player: { gap: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { flex: 1 },
  positions: { flexDirection: 'row', gap: 8 },
  pos: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface, gap: 2 },
  posOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  posShort: { color: palette.text, fontSize: 18, fontWeight: '900' },
  posShortOn: { color: palette.accent },
  posFull: { color: palette.faint, fontSize: 9, fontWeight: '700' },
});
