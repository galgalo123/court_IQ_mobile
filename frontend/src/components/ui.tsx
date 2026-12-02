import { useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { GradientButton, Ionicons, type IconName } from '@/components/kit';
import { palette } from '@/constants/palette';

// A labelled text box that lights up orange while you type in it.
export function Field({ label, icon, ...props }: TextInputProps & { label: string; icon?: IconName }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {label ? <Text style={[styles.label, focused && styles.labelOn]}>{label}</Text> : null}
      <View style={[styles.inputWrap, focused && styles.inputWrapOn]}>
        {icon ? <Ionicons name={icon} size={18} color={focused ? palette.accent : palette.muted} /> : null}
        <TextInput
          placeholderTextColor={palette.faint}
          selectionColor={palette.accent}
          cursorColor={palette.accent}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[styles.input, props.style]}
        />
      </View>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
}) {
  return <GradientButton label={label} onPress={onPress} disabled={disabled} loading={loading} icon={icon} />;
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  labelOn: { color: palette.accent },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
  },
  inputWrapOn: { borderColor: palette.accent, backgroundColor: palette.raised },
  input: { flex: 1, color: palette.text, fontSize: 16, height: '100%' },
});
