import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Card, ErrorText, GhostButton, IconBubble, Ionicons } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { PrimaryButton } from '@/components/ui';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { ROLE_LABEL } from '@/features/roles';
import { haptics } from '@/lib/haptics';

// What a coach or team doctor sees until the manager approves them. Medical records and team plans
// stay private until the manager confirms this really is their coach or doctor.
export default function Pending() {
  const { user, refresh, signOut } = useAuth();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');

  async function check() {
    setChecking(true);
    setNote('');
    try {
      await refresh();
      haptics.tap();
      // If approved, the app switches to the right tabs by itself.
      setNote('Not approved yet. Ask your manager to open the Team tab and tap Approve.');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not reach the server.');
    } finally {
      setChecking(false);
    }
  }

  if (!user) return null;

  return (
    <OnboardingScreen
      title="Waiting for your manager"
      body={`You joined ${user.team.name} as ${ROLE_LABEL[user.role].toLowerCase()}. Your manager needs to approve you before you can see the team.`}
      footer={<PrimaryButton label="Check again" icon="refresh" onPress={check} loading={checking} />}
    >
      <Animated.View entering={ZoomIn.springify().damping(13)} style={styles.badge}>
        <IconBubble icon="hourglass" tone="warning" size={72} />
      </Animated.View>

      <Card style={styles.card}>
        <Step icon="person-add" text="You joined with the team code" done />
        <Step icon="shield-checkmark" text="Your manager approves you from the Team tab" />
        <Step icon="basketball" text="Your tabs open automatically" />
      </Card>

      {note ? <ErrorText>{note}</ErrorText> : null}

      <GhostButton label="Sign out" icon="log-out-outline" tone="error" onPress={signOut} />
    </OnboardingScreen>
  );
}

function Step({ icon, text, done }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; done?: boolean }) {
  return (
    <View style={styles.step}>
      <Ionicons name={done ? 'checkmark-circle' : icon} size={20} color={done ? palette.success : palette.muted} />
      <Text style={[styles.stepText, done && styles.done]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', marginBottom: 8 },
  card: { gap: 14 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { color: palette.text, fontSize: 15, flex: 1 },
  done: { color: palette.muted, textDecorationLine: 'line-through' },
});
