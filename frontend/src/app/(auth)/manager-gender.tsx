import { router } from 'expo-router';

import { Reveal } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { OptionCard } from '@/components/options';
import { onboarding } from '@/features/onboarding';

export default function ManagerGender() {
  function choose(gender: 'men' | 'women') {
    // Changing the gender clears any leagues chosen earlier, since the list depends on it.
    onboarding.manager = { ...onboarding.manager, gender, leagueIds: undefined, teamName: undefined, city: undefined };
    router.push('/manager-find-team');
  }

  return (
    <OnboardingScreen step={2} total={5} label="YOUR TEAM" title="Men’s or women’s team?" body="This decides which leagues you can pick.">
      <Reveal index={0}>
        <OptionCard icon="male" tone="info" title="Men’s team" body="KBF Premier League, Division One, Division Two, KUSA and more" onPress={() => choose('men')} />
      </Reveal>
      <Reveal index={1}>
        <OptionCard icon="female" tone="violet" title="Women’s team" body="KBF Premier League, Division One, KUSA and more" onPress={() => choose('women')} />
      </Reveal>
    </OnboardingScreen>
  );
}
