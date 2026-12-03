import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons, PressableScale } from '@/components/kit';
import { palette } from '@/constants/palette';
import { COUNTRIES, fullNumber, type Country } from '@/features/phone';
import { haptics } from '@/lib/haptics';

export type PhoneValue = { country: Country; local: string };

// The full number to send to the server, in international digits.
export const phoneDigits = (v: PhoneValue) => fullNumber(v.country, v.local);

// A phone number with a country button in front. Kenya is the default; international players tap the
// flag to pick their country. A number typed with its own + code also works.
export function PhoneField({ label, value, onChange }: { label: string; value: PhoneValue; onChange: (v: PhoneValue) => void }) {
  const [picking, setPicking] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, focused && styles.labelOn]}>{label}</Text>
      <View style={[styles.wrap, focused && styles.wrapOn]}>
        <PressableScale haptic="tap" onPress={() => setPicking(true)} style={styles.country} accessibilityLabel={`Country code, ${value.country.name}. Tap to change`}>
          <Text style={styles.flag}>{value.country.flag}</Text>
          <Text style={styles.dial}>+{value.country.dial}</Text>
          <Ionicons name="chevron-down" size={14} color={palette.muted} />
        </PressableScale>
        <TextInput
          value={value.local}
          onChangeText={(local) => onChange({ ...value, local })}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder={value.country.example}
          placeholderTextColor={palette.faint}
          selectionColor={palette.accent}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
      </View>

      <Modal visible={picking} animationType="slide" transparent onRequestClose={() => setPicking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(false)} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <Text style={styles.sheetTitle}>Country code</Text>
          <FlatList
            data={COUNTRIES}
            keyExtractor={(c) => c.code}
            renderItem={({ item }) => {
              const on = item.code === value.country.code;
              return (
                <PressableScale
                  haptic="none"
                  onPress={() => {
                    haptics.select();
                    onChange({ ...value, country: item });
                    setPicking(false);
                  }}
                  style={[styles.row, on && styles.rowOn]}
                >
                  <Text style={styles.flag}>{item.flag}</Text>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowDial}>+{item.dial}</Text>
                  {on ? <Ionicons name="checkmark" size={18} color={palette.accent} /> : null}
                </PressableScale>
              );
            }}
          />
          <Text style={styles.note}>Not listed? Type your number with its + code, for example +39 312 345 6789.</Text>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  labelOn: { color: palette.accent },
  wrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, borderRadius: 16, borderWidth: 1, borderColor: palette.border, minHeight: 54, paddingRight: 14 },
  wrapOn: { borderColor: palette.accent },
  country: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, alignSelf: 'stretch', borderRightWidth: 1, borderRightColor: palette.border, marginRight: 10 },
  flag: { fontSize: 20 },
  dial: { color: palette.text, fontSize: 16, fontWeight: '700' },
  input: { flex: 1, color: palette.text, fontSize: 16, paddingVertical: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '70%', backgroundColor: palette.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 8 },
  sheetTitle: { color: palette.text, fontSize: 18, fontWeight: '900', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 12 },
  rowOn: { backgroundColor: palette.accentSoft },
  rowName: { flex: 1, color: palette.text, fontSize: 16 },
  rowDial: { color: palette.muted, fontSize: 15, fontWeight: '700' },
  note: { color: palette.muted, fontSize: 12, textAlign: 'center', paddingTop: 6 },
});
