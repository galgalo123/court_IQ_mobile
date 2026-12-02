import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { palette } from '@/constants/palette';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { PhotosProvider } from '@/contexts/photos-context';

// Keep the splash screen up until the icon font is ready, so icons never flash in empty.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);
  const fontsReady = fontsLoaded || fontError !== null;

  if (!fontsReady) return null;

  return (
    <AuthProvider>
      <PhotosProvider>
        <RootStack />
      </PhotosProvider>
    </AuthProvider>
  );
}

// Signed-out people see the auth screens. Signed-in people see the tabs for their role; a coach or
// doctor the manager hasn't approved yet sees the waiting screen instead.
function RootStack() {
  const { user: session, ready } = useAuth();

  // The splash screen stays up until the saved session has been read, so nobody sees sign-in flash past.
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  const user = session?.approved ? session : null;
  const role = user?.role;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background }, animation: 'fade_from_bottom' }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !session.approved}>
        <Stack.Screen name="pending" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'Manager'}>
        <Stack.Screen name="(manager)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'Player'}>
        <Stack.Screen name="(player)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'Coach'}>
        <Stack.Screen name="(coach)" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'Medical'}>
        <Stack.Screen name="(medical)" />
      </Stack.Protected>
      {/* A game's live score and box score, and the season stats, opened from any role's tabs. */}
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="game/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="season" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="film/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: '#000' } }} />
      </Stack.Protected>
    </Stack>
  );
}
