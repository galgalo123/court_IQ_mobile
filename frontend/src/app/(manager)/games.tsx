import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FixtureEditor } from '@/components/fixture-editor';
import { FixtureList } from '@/components/fixture-list';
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
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>FIXTURES</Text>
            <Text style={styles.title}>Schedule</Text>
          </View>
          <Pressable onPress={() => openEditor(null)} style={styles.add}>
            <Text style={styles.addText}>+ Add game</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {fixtures === null && !error ? <Text style={styles.muted}>Loading...</Text> : null}
        {fixtures ? (
          <FixtureList
            fixtures={fixtures}
            onPress={openEditor}
            emptyText="No games yet. Tap Add game to schedule your first fixture, or to add a game that was already played."
          />
        ) : null}
      </ScrollView>

      <FixtureEditor
        visible={open}
        fixture={editing}
        team={user.team}
        userId={user.serverId}
        onClose={() => setOpen(false)}
        onSaved={reload}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 24, gap: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  kicker: { color: palette.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.text, fontSize: 32, fontWeight: '700' },
  add: { backgroundColor: palette.text, borderRadius: 12, paddingHorizontal: 16, height: 44, justifyContent: 'center' },
  addText: { color: palette.inverse, fontSize: 15, fontWeight: '700' },
  muted: { color: palette.muted, fontSize: 14 },
  error: { color: palette.error, fontSize: 14 },
});
