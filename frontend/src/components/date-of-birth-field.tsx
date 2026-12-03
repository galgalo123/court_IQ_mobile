import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GhostButton, Ionicons, PressableScale } from '@/components/kit';
import { palette } from '@/constants/palette';
import { haptics } from '@/lib/haptics';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Dob = { day: number | null; month: number | null; year: number | null }; // month 1-12

export const EMPTY_DOB: Dob = { day: null, month: null, year: null };

export function daysIn(month: number | null, year: number | null): number {
  if (month === null) return 31;
  return new Date(year ?? 2000, month, 0).getDate(); // 2000 is a leap year, so 29 Feb stays possible
}

// "2008-05-12" once all three are chosen, "" when none are, and null when only some are.
export function dobToIso(d: Dob): string | null {
  if (d.day === null && d.month === null && d.year === null) return '';
  if (d.day === null || d.month === null || d.year === null) return null;
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

type Part = 'day' | 'month' | 'year';

// Date of birth without typing: tap Day, Month and Year and pick each from a grid. Years start at ages
// players usually are (from 10 up to 50), newest first, so nobody scrolls far.
export function DateOfBirthField({ label, value, onChange }: { label: string; value: Dob; onChange: (d: Dob) => void }) {
  const [part, setPart] = useState<Part | null>(null);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 41 }, (_, i) => thisYear - 10 - i);

  function choose(p: Part, n: number) {
    haptics.select();
    const next = { ...value, [p]: n };
    // Keep the day valid when the month or year changes (31 -> 30 for April, 29 Feb in a non-leap year).
    const max = daysIn(next.month, next.year);
    if (next.day !== null && next.day > max) next.day = max;
    onChange(next);
    // Move straight on to the next unchosen part, so the whole date takes three taps.
    const order: Part[] = ['day', 'month', 'year'];
    const after = order.slice(order.indexOf(p) + 1).find((q) => next[q] === null);
    setPart(after ?? null);
  }

  const options: { n: number; text: string }[] =
    part === 'day'
      ? Array.from({ length: daysIn(value.month, value.year) }, (_, i) => ({ n: i + 1, text: String(i + 1) }))
      : part === 'month'
        ? MONTHS.map((m, i) => ({ n: i + 1, text: m }))
        : years.map((y) => ({ n: y, text: String(y) }));

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.parts}>
        <Chip title="Day" text={value.day === null ? null : String(value.day)} onPress={() => setPart('day')} />
        <Chip title="Month" text={value.month === null ? null : MONTHS[value.month - 1]} onPress={() => setPart('month')} />
        <Chip title="Year" text={value.year === null ? null : String(value.year)} onPress={() => setPart('year')} wide />
      </View>
      {value.day !== null || value.month !== null || value.year !== null ? (
        <PressableScale haptic="tap" onPress={() => onChange(EMPTY_DOB)} style={styles.clear}>
          <Text style={styles.clearText}>Clear</Text>
        </PressableScale>
      ) : null}

      <Modal visible={part !== null} animationType="slide" transparent onRequestClose={() => setPart(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPart(null)} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <Text style={styles.sheetTitle}>{part === 'day' ? 'Day' : part === 'month' ? 'Month' : 'Year of birth'}</Text>
          <ScrollView contentContainerStyle={styles.grid}>
            {options.map((o) => {
              const on = part !== null && value[part] === o.n;
              return (
                <PressableScale
                  key={o.n}
                  haptic="none"
                  onPress={() => part && choose(part, o.n)}
                  style={[styles.option, part === 'year' && styles.optionWide, part === 'month' && styles.optionMonth, on && styles.optionOn]}
                >
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>{o.text}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
          <GhostButton label="Done" icon="checkmark" onPress={() => setPart(null)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function Chip({ title, text, onPress, wide }: { title: string; text: string | null; onPress: () => void; wide?: boolean }) {
  return (
    <PressableScale haptic="tap" onPress={onPress} style={[styles.chip, wide && styles.chipWide, text !== null && styles.chipSet]}>
      <Text style={styles.chipTitle}>{title.toUpperCase()}</Text>
      <View style={styles.chipRow}>
        <Text style={[styles.chipText, text === null && styles.chipEmpty]}>{text ?? 'Tap'}</Text>
        <Ionicons name="chevron-down" size={14} color={palette.muted} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  parts: { flexDirection: 'row', gap: 10 },
  chip: { flex: 1, gap: 2, padding: 12, borderRadius: 16, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  chipWide: { flex: 1.3 },
  chipSet: { borderColor: palette.accent },
  chipTitle: { color: palette.faint, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  chipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chipText: { color: palette.text, fontSize: 18, fontWeight: '800' },
  chipEmpty: { color: palette.faint, fontWeight: '600' },
  clear: { alignSelf: 'flex-end', paddingHorizontal: 6 },
  clearText: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '75%', backgroundColor: palette.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 12 },
  sheetTitle: { color: palette.text, fontSize: 18, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  option: { width: '12.4%', aspectRatio: 1, borderRadius: 12, backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.border },
  optionMonth: { width: '23%', aspectRatio: 2 },
  optionWide: { width: '23%', aspectRatio: 1.9 },
  optionOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  optionText: { color: palette.text, fontSize: 16, fontWeight: '800' },
  optionTextOn: { color: '#fff' },
});
