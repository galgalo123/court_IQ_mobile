import { ActivityIndicator } from 'react-native';

import { FixtureList } from '@/components/fixture-list';
import { ErrorText, Screen } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useFixtures } from '@/lib/use-fixtures';

export default function CoachGames() {
  const { fixtures, error } = useFixtures();

  return (
    <Screen kicker="GAMES" title="Schedule">
      <ErrorText>{error}</ErrorText>
      {fixtures === null && !error ? <ActivityIndicator color={palette.accent} /> : null}
      {fixtures ? <FixtureList fixtures={fixtures} emptyText="The team manager hasn’t added any games yet." /> : null}
    </Screen>
  );
}
