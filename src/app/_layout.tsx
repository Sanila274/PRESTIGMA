import { useFonts } from 'expo-font';
import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import 'react-native-reanimated';

import { ProgressProvider } from '@/storage/ProgressContext';
import { colors } from '@/ui/theme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync();

/** Web-only back button drawn in SVG, so the web build needs no image assets. */
function WebBack() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ paddingHorizontal: 12, paddingVertical: 6 }}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M19 12H5M11 6l-6 6 6 6" />
      </Svg>
    </Pressable>
  );
}

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, border: colors.border, primary: colors.accent, text: colors.text },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ SpaceMono: require('../../assets/fonts/SpaceMono-Regular.ttf') });

  // A font that fails to load is not fatal: the app falls back to the system font.
  const ready = loaded || !!error;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <ProgressProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg }, ...(Platform.OS === 'web' ? { headerLeft: () => <WebBack /> } : null) }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="play/sequence" options={{ title: 'Number sequences' }} />
          <Stack.Screen name="play/visual" options={{ title: 'Visual matrices' }} />
          <Stack.Screen name="play/signal" options={{ title: 'Signal or Noise' }} />
          <Stack.Screen name="play/anomaly" options={{ title: 'Find the anomaly' }} />
          <Stack.Screen name="play/lab" options={{ title: 'Probability Lab' }} />
          <Stack.Screen name="play/cases" options={{ title: 'Case files' }} />
          <Stack.Screen name="play/whodunit" options={{ title: 'Whodunit' }} />
          <Stack.Screen name="play/rsquared" options={{ title: 'Guess the (√r²)²' }} />
          <Stack.Screen name="play/daily" options={{ title: 'Daily Gauntlet' }} />
          <Stack.Screen name="play/case/[id]" options={{ title: 'Investigation' }} />
        </Stack>
      </ProgressProvider>
    </ThemeProvider>
  );
}
