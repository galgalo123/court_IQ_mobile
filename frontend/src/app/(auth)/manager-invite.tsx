import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { GhostButton, HeroCard, IconBubble, Ionicons } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { onboarding } from '@/features/onboarding';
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
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  body: { color: palette.muted, fontSize: 15 },
  badgeWrap: { alignSelf: 'center' },
  codeCard: { alignItems: 'center', paddingVertical: 28 },
  codeLabel: { color: palette.accent, fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  code: { color: palette.text, fontSize: 42, fontWeight: '900', letterSpacing: 6, fontVariant: ['tabular-nums'] },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { color: palette.muted, fontSize: 13 },
});
