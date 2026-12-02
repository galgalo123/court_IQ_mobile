import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { FixtureEditor } from '@/components/fixture-editor';
import { FixtureList } from '@/components/fixture-list';
import { ErrorText, GradientButton, Screen } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import type { Fixture } from '@/lib/api';
import { useFixtures } from '@/lib/use-fixtures';

export default function ManagerFixtures() {
  const { user } = useAuth();
  const { fixtures, error, reload } = useFixtures();
  const [editing, setEditing] = useState<Fixture | null>(null);
  const [open, setOpen] = useState(false);

  function openEditor(fixture: Fixture | null) {
    setEditing(fixture);
    setOpen(true);
  }

  if (!user) return null;

  return (
    <>
      <Screen
        kicker="FIXTURES"
        title="Schedule"
        subtitle="Tap a game to edit it or enter the final score."
        right={<GradientButton label="Add" icon="add" size="md" onPress={() => openEditor(null)} />}
      >
        <ErrorText>{error}</ErrorText>
        {fixtures === null && !error ? <ActivityIndicator color={palette.accent} /> : null}
        {fixtures ? (
          <FixtureList
            fixtures={fixtures}
            onPress={openEditor}
            emptyText="Tap Add to schedule your first fixture, or to add a game that was already played."
          />
        ) : null}
      </Screen>

      <FixtureEditor
        visible={open}
        fixture={editing}
        team={user.team}
        userId={user.serverId}
        onClose={() => setOpen(false)}
        onSaved={reload}
      />
    </>
  );
}
