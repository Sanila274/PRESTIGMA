import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { ProgressProvider } from '@/storage/ProgressContext';
import { colors } from '@/ui/theme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, border: colors.border, primary: colors.accent, text: colors.text },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ SpaceMono: require('../../assets/fonts/SpaceMono-Regular.ttf') });

  useEffect(() => {
    if (error) throw error;
  }, [error]);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <ThemeProvider value={theme}>
      <ProgressProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="play/sequence" options={{ title: 'Number sequences' }} />
          <Stack.Screen name="play/visual" options={{ title: 'Visual matrices' }} />
          <Stack.Screen name="play/signal" options={{ title: 'Signal or Noise' }} />
          <Stack.Screen name="play/anomaly" options={{ title: 'Find the anomaly' }} />
          <Stack.Screen name="play/lab" options={{ title: 'Probability Lab' }} />
          <Stack.Screen name="play/case001" options={{ title: 'Case 001' }} />
        </Stack>
      </ProgressProvider>
    </ThemeProvider>
  );
}
