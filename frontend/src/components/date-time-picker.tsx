import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Ionicons } from '@/components/kit';
import { haptics } from '@/lib/haptics';

import { palette } from '@/constants/palette';
import { formatDay, formatTime, monthTitle } from '@/features/fixtures';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const MINUTES = [0, 15, 30, 45];

// A calendar and tip-off time picker built from plain views, so it works the same on Android, iOS and web.
// Past dates are allowed, so the manager can add games that were already played. With withTime={false} it
// picks a day only, for example an injury date.
export function DateTimePicker({
  value,
  onChange,
  withTime = true,
}: {
  value: Date;
  onChange: (d: Date) => void;
  withTime?: boolean;
}) {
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
    haptics.select();
    onChange(new Date(view.year, view.month, day, value.getHours(), value.getMinutes()));
  }

  function pickTime(hours: number, minutes: number) {
    haptics.select();
    const d = new Date(value);
    d.setHours(hours, minutes, 0, 0);
    onChange(d);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.summaryRow}>
        <Ionicons name="calendar" size={18} color={palette.accent} />
        <Text style={styles.summary}>
          {withTime ? `${formatDay(value)} · ${formatTime(value)}` : formatDay(value)}
        </Text>
      </View>

      <View style={styles.monthRow}>
        <Pressable onPress={() => shiftMonth(-1)} style={styles.nav} accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={styles.month}>{monthTitle(view.year, view.month)}</Text>
        <Pressable onPress={() => shiftMonth(1)} style={styles.nav} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={20} color={palette.text} />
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

      {withTime ? (
        <>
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
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 22, padding: 14, gap: 10 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.accentSoft, borderRadius: 14, padding: 12 },
  summary: { color: palette.accent, fontSize: 15, fontWeight: '800' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center' },
  month: { color: palette.text, fontSize: 16, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  weekday: { color: palette.faint, fontSize: 12, fontWeight: '800', textAlign: 'center', textAlignVertical: 'center' },
  day: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: palette.accent },
  dayOn: { backgroundColor: palette.accent, borderColor: palette.accent },
  dayText: { color: palette.text, fontSize: 14, fontWeight: '600' },
  dayTextOn: { color: '#fff', fontWeight: '900' },
  label: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderColor: palette.border, borderWidth: 1.5, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, minWidth: 52, alignItems: 'center', backgroundColor: palette.background },
  chipOn: { backgroundColor: palette.accentSoft, borderColor: palette.accent },
  chipText: { color: palette.text, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: palette.accent },
});
