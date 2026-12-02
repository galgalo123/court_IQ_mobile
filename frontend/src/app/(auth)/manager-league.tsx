import { router } from 'expo-router';
import { useState } from 'react';

import { ErrorText } from '@/components/kit';
import { LeaguePicker } from '@/components/league-picker';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { PrimaryButton } from '@/components/ui';
import { onboarding } from '@/features/onboarding';
import { haptics } from '@/lib/haptics';

export default function ManagerLeague() {
  const gender = onboarding.manager.gender ?? 'men';
  const [selected, setSelected] = useState<string[]>(onboarding.manager.leagueIds ?? []);
  const [error, setError] = useState('');

  function next() {
    if (selected.length === 0) {
      haptics.warning();
      return setError('Choose at least one league.');
    }
    setError('');
    onboarding.manager = { ...onboarding.manager, leagueIds: selected };
    router.push('/manager-team');
  }

  return (
    <OnboardingScreen
      step={3}
      total={4}
      label="YOUR LEAGUES"
      title="Where do you play?"
      body="Tick every league the team plays in this season, for example the KBF Premier League and KUSA. You can change this later."
      footer={
        <PrimaryButton
          label={selected.length > 1 ? `Continue with ${selected.length} leagues` : 'Continue'}
          icon="arrow-forward"
          onPress={next}
        />
      }
    >
      <LeaguePicker gender={gender} selected={selected} onChange={setSelected} />
      <ErrorText>{error}</ErrorText>
    </OnboardingScreen>
  );
}
