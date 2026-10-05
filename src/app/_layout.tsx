import '@/global.css';
import '@/i18n';

import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { reloadAppAsync } from 'expo';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { QuranDbProvider } from '@/db/QuranDb';
import { startKhatmahTracking } from '@/features/khatmah/khatmah';
import { applyDirection } from '@/i18n/direction';
import { useSettings } from '@/stores/settings';
import { ThemeController } from '@/theme/ThemeController';
import { FONTS } from '@/theme/tokens';
import { useColors } from '@/theme/useTheme';
import { ToastHost } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync();

// Web preview: expo-sqlite needs a cross-origin isolated page. The dev server
// adds the headers on every route except the bare "/", so hop to "/(tabs)".
if (Platform.OS === 'web' && typeof window !== 'undefined' && !window.crossOriginIsolated && window.location.pathname === '/') {
  window.location.replace('/(tabs)');
}

// Make the native layout direction match the saved language before anything
// renders. On a mismatch (first launch on a non-Arabic device) reload once,
// while the splash screen is still showing.
if (applyDirection(useSettings.getState().language)) {
  reloadAppAsync('Apply text direction').catch(() => {});
}

startKhatmahTracking();

/** Settings load asynchronously on web only; native storage is synchronous. */
function useSettingsHydrated() {
  return useSyncExternalStore(
    (cb) => useSettings.persist.onFinishHydration(cb),
    () => useSettings.persist.hasHydrated(),
  );
}

export default function RootLayout() {
  const colors = useColors();
  const hydrated = useSettingsHydrated();
  const language = useSettings((s) => s.language);
  useEffect(() => {
    if (Platform.OS === 'web') applyDirection(language);
  }, [language]);
  const [fontsLoaded] = useFonts({
    [FONTS.ui]: IBMPlexSansArabic_400Regular,
    [FONTS.uiMedium]: IBMPlexSansArabic_500Medium,
    [FONTS.uiSemibold]: IBMPlexSansArabic_600SemiBold,
    [FONTS.quran]: require('../../assets/fonts/UthmanicHafs.ttf'),
  });

  if (!fontsLoaded || !hydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <ThemeController />
        <Suspense fallback={<View style={{ flex: 1, backgroundColor: colors.bg }} />}>
          <QuranDbProvider>
            <HideSplash />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
                animation: 'fade',
              }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="mushaf/[page]" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="read/[surah]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen
                name="ayah/[id]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.55, 0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 28,
                  contentStyle: { backgroundColor: colors.surface },
                }}
              />
              <Stack.Screen
                name="share/[id]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 28,
                  contentStyle: { backgroundColor: colors.surface },
                }}
              />
              <Stack.Screen
                name="khatmah/new"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.95],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 28,
                  contentStyle: { backgroundColor: colors.surface },
                }}
              />
            </Stack>
          </QuranDbProvider>
        </Suspense>
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Hides the splash screen once the database is ready (inside Suspense). */
function HideSplash() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  return null;
}
