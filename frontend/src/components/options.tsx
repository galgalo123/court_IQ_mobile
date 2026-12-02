import { StyleSheet, Text, View } from 'react-native';

import { IconBubble, Ionicons, PressableScale, type IconName, type Tone } from '@/components/kit';
import { palette } from '@/constants/palette';

// A pill you tap to choose. Selected pills turn orange.
export function Choice({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  return (
    <PressableScale haptic="select" onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      {icon ? <Ionicons name={icon} size={16} color={selected ? palette.accent : palette.muted} /> : null}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </PressableScale>
  );
}

// A big tappable card with an icon, title, description and arrow.
export function OptionCard({
  title,
  body,
  onPress,
  icon,
  tone = 'accent',
}: {
  title: string;
  body: string;
  onPress: () => void;
  icon?: IconName;
  tone?: Tone;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.97} style={styles.card}>
      {icon ? <IconBubble icon={icon} tone={tone} size={48} /> : null}
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardBody}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={palette.muted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderColor: palette.border,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 15,
    backgroundColor: palette.surface,
  },
  chipOn: { backgroundColor: palette.accentSoft, borderColor: palette.accent },
  chipText: { color: palette.text, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: palette.accent },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
  },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { color: palette.text, fontSize: 17, fontWeight: '800' },
  cardBody: { color: palette.muted, fontSize: 13, lineHeight: 19 },
});
