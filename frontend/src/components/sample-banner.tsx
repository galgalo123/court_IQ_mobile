import { StyleSheet, Text, View } from 'react-native';

import { Ionicons } from '@/components/kit';
import { palette } from '@/constants/palette';
import { SHOW_SAMPLE_DATA } from '@/features/sample';

// Marks every screen that shows example numbers, so nobody mistakes them for real data.
export function SampleBanner() {
  if (!SHOW_SAMPLE_DATA) return null;
  return (
    <View style={styles.banner}>
      <Ionicons name="flask" size={14} color={palette.warning} />
      <Text style={styles.text}>SAMPLE DATA · for presentation only</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.warningSoft, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 },
  text: { color: palette.warning, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
});
