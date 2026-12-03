import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Card, ErrorText, GhostButton, GradientButton, IconBubble, Ionicons, PressableScale } from '@/components/kit';
import { Field } from '@/components/ui';
import { palette } from '@/constants/palette';
import { changePasswordOnServer, makeResetCodeOnServer, type ResetCode } from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Profile: change your own password. Other devices are signed out; this one stays signed in.
export function ChangePasswordCard() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function save() {
    if (next.length < 8) {
      haptics.warning();
      return setError('Your new password must be at least 8 characters.');
    }
    setBusy(true);
    setError('');
    try {
      await changePasswordOnServer(current, next);
      haptics.success();
      setDone(true);
      setOpen(false);
      setCurrent('');
      setNext('');
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not change your password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <PressableScale haptic="tap" onPress={() => setOpen((o) => !o)} style={styles.head}>
        <IconBubble icon="key" tone="violet" size={40} />
        <View style={styles.headText}>
          <Text style={styles.title}>Change password</Text>
          <Text style={styles.sub}>{done ? 'Password changed. Your other devices were signed out.' : 'Signs you out on your other devices'}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={palette.muted} />
      </PressableScale>
      {open ? (
        <Animated.View entering={FadeInDown.duration(250)} style={styles.form}>
          <Field label="Current password" icon="lock-closed-outline" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
          <Field label="New password" icon="lock-open-outline" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" autoComplete="new-password" placeholder="At least 8 characters" />
          <ErrorText>{error}</ErrorText>
          <GradientButton label="Save new password" icon="checkmark" size="md" onPress={save} loading={busy} />
        </Animated.View>
      ) : null}
    </Card>
  );
}

// Team list: the manager (or the coach, for the manager) makes a one-time code for someone who forgot
// their password, then reads it out or sends it in a message.
export function ResetPasswordButton({ teamId, userId, name }: { teamId: string; userId: number; name: string }) {
  const [code, setCode] = useState<ResetCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function make() {
    setBusy(true);
    setError('');
    try {
      setCode(await makeResetCodeOnServer(teamId, userId));
      haptics.success();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not make a code.');
    } finally {
      setBusy(false);
    }
  }

  // Opens the share sheet (WhatsApp, SMS...) with the code and what to do with it.
  function send() {
    if (!code) return;
    haptics.tap();
    Share.share({ message: `Your CourtIQ reset code is ${code.code}. Open CourtIQ, tap "Forgot password?" and enter it within 30 minutes.` }).catch(() => {});
  }

  if (!code) {
    return (
      <View>
        <GhostButton label={busy ? 'Making code…' : 'Reset password'} icon="key-outline" onPress={make} disabled={busy} />
        <ErrorText>{error}</ErrorText>
      </View>
    );
  }
  const until = new Date(code.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <Animated.View entering={FadeIn} style={styles.codeBox}>
      <Text style={styles.codeLabel}>RESET CODE FOR {name.split(' ')[0].toUpperCase()}</Text>
      <Text style={styles.code} selectable>
        {code.code.slice(0, 3)} {code.code.slice(3)}
      </Text>
      <Text style={styles.sub}>Works once, until {until}. They tap “Forgot password?” on the sign-in screen.</Text>
      <GhostButton label="Send as a message" icon="paper-plane-outline" onPress={send} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headText: { flex: 1, gap: 2 },
  title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  sub: { color: palette.muted, fontSize: 13 },
  form: { gap: 10 },
  codeBox: { gap: 6, padding: 12, borderRadius: 14, backgroundColor: palette.violetSoft, borderWidth: 1, borderColor: palette.border },
  codeLabel: { color: palette.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  code: { color: palette.text, fontSize: 34, fontWeight: '900', letterSpacing: 6, fontVariant: ['tabular-nums'] },
});
