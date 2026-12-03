import { router } from 'expo-router';
import { useState } from 'react';

import { ErrorText } from '@/components/kit';
import { OnboardingScreen } from '@/components/onboarding-screen';
import { Field, PrimaryButton } from '@/components/ui';
import { onboarding } from '@/features/onboarding';
import { registerManagerOnServer, toAppTeam } from '@/lib/api';
import { haptics } from '@/lib/haptics';

export default function ManagerTeam() {
  const [teamName, setTeamName] = useState(onboarding.manager.teamName ?? '');
  const [country, setCountry] = useState('Kenya');
  const [city, setCity] = useState(onboarding.manager.city ?? '');
  const [venue, setVenue] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function create() {
    const draft = onboarding.manager;
    if (!draft.name || !draft.email || !draft.phone || !draft.password || !draft.gender || !draft.leagueIds?.length) {
      haptics.warning();
      return setError('Some details are missing. Start again from Create a team.');
    }
    if (!teamName.trim()) {
      haptics.warning();
      return setError("Enter your team's name.");
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await registerManagerOnServer({
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        password: draft.password,
        teamName: teamName.trim(),
        gender: draft.gender,
        leagueIds: draft.leagueIds,
        country: country.trim(),
        city: city.trim(),
        homeVenue: venue.trim(),
      });

      // The session starts only after the manager has seen the code, so the invite screen stays visible.
      onboarding.pending = {
        code: result.code,
        token: result.token,
        user: {
          name: result.name,
          email: result.email,
          role: 'Manager',
          serverId: result.userId,
          approved: true,
          team: toAppTeam(result.team),
        },
      };
      onboarding.manager = {};
      haptics.success();
      router.push('/manager-invite');
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not create the team.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <OnboardingScreen
      step={5}
      total={5}
      label="TEAM DETAILS"
      title="Name your team"
      body="This is how your team appears to players, staff and on every box score."
      footer={<PrimaryButton label="Create team" icon="sparkles" onPress={create} loading={submitting} />}
    >
      <Field label="Team name" icon="shield-outline" value={teamName} onChangeText={setTeamName} placeholder="e.g. USIU Tigers" />
      <Field label="Country" icon="flag-outline" value={country} onChangeText={setCountry} />
      <Field label="City" icon="business-outline" value={city} onChangeText={setCity} placeholder="e.g. Nairobi" />
      <Field label="Home venue" icon="location-outline" value={venue} onChangeText={setVenue} placeholder="e.g. USIU-Africa Sports Complex" />
      <ErrorText>{error}</ErrorText>
    </OnboardingScreen>
  );
}
