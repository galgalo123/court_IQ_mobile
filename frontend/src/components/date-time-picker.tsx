import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/constants/palette';
import { formatDay, formatTime, monthTitle } from '@/features/fixtures';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const MINUTES = [0, 15, 30, 45];

// A calendar and tip-off time picker built from plain views, so it works the same on Android, iOS and web.
// Past dates are allowed, so the manager can add games that were already played.
export function DateTimePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const [view, setView] = useState({ year: value.getFullYear(), month: value.getMonth() });

  const first = new Date(view.year, view.month, 1);
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(first.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();
  const isSameDay = (d: Date, day: number) =>
    d.getFullYear() === view.year && d.getMonth() === view.month && d.getDate() === day;

  function shiftMonth(delta: number) {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  function pickDay(day: number) {
    onChange(new Date(view.year, view.month, day, value.getHours(), value.getMinutes()));
  }

  function pickTime(hours: number, minutes: number) {
    const d = new Date(value);
    d.setHours(hours, minutes, 0, 0);
    onChange(d);
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.summary}>
        {formatDay(value)} · {formatTime(value)}
      </Text>

      <View style={styles.monthRow}>
        <Pressable onPress={() => shiftMonth(-1)} style={styles.nav} accessibilityLabel="Previous month">
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{monthTitle(view.year, view.month)}</Text>
        <Pressable onPress={() => shiftMonth(1)} style={styles.nav} accessibilityLabel="Next month">
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEKDAYS.map((w, i) => (
          <Text key={`w${i}`} style={[styles.cell, styles.weekday]}>
            {w}
          </Text>
        ))}
        {cells.map((day, i) =>
          day === null ? (
            <View key={`e${i}`} style={styles.cell} />
          ) : (
            <Pressable key={`d${day}`} onPress={() => pickDay(day)} style={styles.cell}>
              <View style={[styles.day, isSameDay(today, day) && styles.today, isSameDay(value, day) && styles.dayOn]}>
                <Text style={[styles.dayText, isSameDay(value, day) && styles.dayTextOn]}>{day}</Text>
              </View>
            </Pressable>
          ),
        )}
      </View>

      <Text style={styles.label}>TIP-OFF HOUR</Text>
      <View style={styles.chips}>
        {HOURS.map((h) => {
          const on = value.getHours() === h;
          return (
            <Pressable key={h} onPress={() => pickTime(h, value.getMinutes())} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {h % 12 === 0 ? 12 : h % 12}
                {h < 12 ? 'am' : 'pm'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.label}>MINUTES</Text>
      <View style={styles.chips}>
        {MINUTES.map((m) => {
          const on = value.getMinutes() === m;
          return (
            <Pressable key={m} onPress={() => pickTime(value.getHours(), m)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>:{m.toString().padStart(2, '0')}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  summary: { color: palette.text, fontSize: 16, fontWeight: '700' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  navText: { color: palette.text, fontSize: 26 },
  month: { color: palette.text, fontSize: 15, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  weekday: { color: palette.muted, fontSize: 12, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: palette.muted },
  dayOn: { backgroundColor: palette.text, borderColor: palette.text },
  dayText: { color: palette.text, fontSize: 14 },
  dayTextOn: { color: palette.inverse, fontWeight: '700' },
  label: { color: palette.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderColor: palette.border, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, minWidth: 48, alignItems: 'center' },
  chipOn: { backgroundColor: palette.text, borderColor: palette.text },
  chipText: { color: palette.text, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: palette.inverse },
});
