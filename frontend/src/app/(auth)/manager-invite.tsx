import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { MAX_PHOTO_BYTES, readPicked } from '@/components/editable-photo';
import { Card, ErrorText, GhostButton, HeroCard, IconBubble, Ionicons, PressableScale } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { onboarding } from '@/features/onboarding';
import { setAuthToken, uploadPhotoOnServer } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { shareTeamCode } from '@/lib/share';

export default function ManagerInvite() {
  const { signIn } = useAuth();
  const pending = onboarding.pending;

  if (!pending) {
    return (
      <OnboardingScreen title="Nothing to show">
        <Text style={styles.body}>Create a team again from the sign-in screen.</Text>
      </OnboardingScreen>
    );
  }

  function openTeam() {
    const { user, token } = pending!;
    onboarding.pending = null;
    signIn(user, token); // switches the app to the manager's dashboard
  }

  return (
    <OnboardingScreen
      title={`${pending.user.team.name} is ready`}
      body="Share this code with your players, head coach and team doctor. Everyone uses the same code, and it keeps working until you replace it from the Team tab."
      footer={<PrimaryButton label="Open my team" icon="arrow-forward" onPress={openTeam} />}
    >
      <Animated.View entering={ZoomIn.springify().damping(13)} style={styles.badgeWrap}>
        <IconBubble icon="trophy" tone="accent" size={72} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).duration(450)}>
        <HeroCard style={styles.codeCard}>
          <Text style={styles.codeLabel}>TEAM CODE</Text>
          <Text style={styles.code}>{pending.code}</Text>
          <View style={styles.hint}>
            <Ionicons name="people" size={14} color={palette.muted} />
            <Text style={styles.hintText}>Players · Head coach · Team doctor</Text>
          </View>
        </HeroCard>
      </Animated.View>

      <GhostButton label="Share code" icon="share-outline" tone="accent" onPress={() => shareTeamCode(pending.user.team.name, pending.code)} />

      <LogoStep teamId={Number(pending.user.team.id)} userId={pending.user.serverId} token={pending.token} />
    </OnboardingScreen>
  );
}

// Optional: add the team logo now. It shows on the team page, box scores and everyone's home screen,
// and can be changed later from the Profile tab.
function LogoStep({ teamId, userId, token }: { teamId: number; userId: number; token: string }) {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick() {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
      if (result.canceled || !result.assets[0]) return;
      const picked = readPicked(result.assets[0]);
      if (!picked) return setError('That image could not be read. Try another one.');
      if (picked.base64.length * 0.75 > MAX_PHOTO_BYTES) return setError('That image is too large. Pick a smaller one.');
      setBusy(true);
      setAuthToken(token); // the session starts on the next screen; the upload needs the new account's token now
      await uploadPhotoOnServer('team', teamId, userId, picked.base64, picked.contentType);
      setUri(result.assets[0].uri);
      haptics.success();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not save the logo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.logoCard}>
      <PressableScale haptic="tap" onPress={pick} disabled={busy} style={styles.logoRow} accessibilityLabel="Add a team logo">
        <View style={styles.logoBox}>
          {uri ? <Image source={{ uri }} style={styles.logoImg} contentFit="cover" /> : <Ionicons name="image-outline" size={28} color={palette.muted} />}
        </View>
        <View style={styles.flex}>
          <Text style={styles.logoTitle}>{uri ? 'Team logo added' : 'Add your team logo'}</Text>
          <Text style={styles.body}>{busy ? 'Uploading…' : uri ? 'Tap to change it.' : 'Optional. Shown on box scores and every home screen.'}</Text>
        </View>
        <Ionicons name={uri ? 'checkmark-circle' : 'add-circle'} size={24} color={uri ? palette.success : palette.accent} />
      </PressableScale>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { color: palette.muted, fontSize: 15 },
  logoCard: { gap: 6 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoBox: { width: 60, height: 60, borderRadius: 16, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: 60, height: 60 },
  logoTitle: { color: palette.text, fontSize: 16, fontWeight: '800' },
  badgeWrap: { alignSelf: 'center' },
  codeCard: { alignItems: 'center', paddingVertical: 28 },
  codeLabel: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  code: { color: palette.text, fontSize: 42, fontWeight: '900', letterSpacing: 6, fontVariant: ['tabular-nums'] },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { color: palette.muted, fontSize: 13 },
});
