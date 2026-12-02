import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton, StepProgress } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';

// Shared frame for the sign-up steps: back button, progress bar, big title, then the form.
export function OnboardingScreen({
  step,
  total,
  label,
  title,
  body,
  children,
  footer,
}: {
  step?: number;
  total?: number;
  label?: string;
  title: string;
  body?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.night} style={styles.glow} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.top}>
            {router.canGoBack() ? (
              <IconButton icon="arrow-back" accessibilityLabel="Back" onPress={() => router.back()} size={42} />
            ) : (
              <View style={styles.spacer} />
            )}
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {step && total && label ? <StepProgress step={step} total={total} label={label} /> : null}
            <Animated.View entering={FadeInDown.duration(450)} style={styles.titleBlock}>
              <Text style={styles.title}>{title}</Text>
              {body ? <Text style={styles.body}>{body}</Text> : null}
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(100).duration(450)} style={styles.form}>
              {children}
            </Animated.View>
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 400 },
  top: { paddingHorizontal: 20, paddingTop: 8, height: 54, justifyContent: 'center' },
  spacer: { height: 42 },
  content: { padding: 24, paddingTop: 8, gap: 22, paddingBottom: 40 },
  titleBlock: { gap: 10 },
  title: { color: palette.text, fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  body: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  form: { gap: 16 },
  footer: { paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8 },
});
