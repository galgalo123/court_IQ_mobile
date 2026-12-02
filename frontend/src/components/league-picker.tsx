import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/constants/palette';
import { leaguesFor, type TeamGender } from '@/features/league';

// Tick-box list of leagues. A team can be in more than one.
export function LeaguePicker({
  gender,
  selected,
  onChange,
}: {
  gender: TeamGender;
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  return (
    <View style={styles.list}>
      {leaguesFor(gender).map((league) => {
        const on = selected.includes(league.id);
        return (
          <Pressable
            key={league.id}
            onPress={() => toggle(league.id)}
            style={[styles.card, on && styles.cardOn]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
          >
            <View style={[styles.box, on && styles.boxOn]}>{on ? <Text style={styles.tick}>✓</Text> : null}</View>
            <View style={styles.text}>
              <Text style={styles.title}>{league.name}</Text>
              <Text style={styles.body}>{league.tier}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 16 },
  cardOn: { borderColor: palette.text },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: palette.muted, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: palette.text, borderColor: palette.text },
  tick: { color: palette.inverse, fontSize: 14, fontWeight: '800' },
  text: { flex: 1, gap: 4 },
  title: { color: palette.text, fontSize: 16, fontWeight: '700' },
  body: { color: palette.muted, fontSize: 13, lineHeight: 18 },
});
