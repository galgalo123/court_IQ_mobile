import { Stack } from 'expo-router';

import { palette } from '@/constants/palette';

// The sign-in and onboarding screens slide in from the side. The session lives in the root layout.
export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background }, animation: 'slide_from_right' }}
    />
  );
}
