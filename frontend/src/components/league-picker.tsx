import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Ionicons, PressableScale, Reveal } from '@/components/kit';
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
      {leaguesFor(gender).map((league, i) => {
        const on = selected.includes(league.id);
        return (
          <Reveal key={league.id} index={i}>
            <PressableScale
              haptic="select"
              scaleTo={0.97}
              onPress={() => toggle(league.id)}
              style={[styles.card, on && styles.cardOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <View style={[styles.box, on && styles.boxOn]}>
                {on ? (
                  <Animated.View entering={ZoomIn.springify()}>
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  </Animated.View>
                ) : null}
              </View>
              <View style={styles.text}>
                <Text style={[styles.title, on && styles.titleOn]}>{league.name}</Text>
                <Text style={styles.body}>{league.tier}</Text>
              </View>
            </PressableScale>
          </Reveal>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1.5, borderRadius: 20, padding: 16 },
  cardOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  box: { width: 26, height: 26, borderRadius: 9, borderWidth: 2, borderColor: palette.borderStrong, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  text: { flex: 1, gap: 3 },
  title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  titleOn: { color: palette.accent },
  body: { color: palette.muted, fontSize: 13, lineHeight: 18 },
});
