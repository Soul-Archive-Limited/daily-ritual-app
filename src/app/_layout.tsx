import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Intro, type CoverFacts } from '@/components/Intro';
import { useSetupPreview } from '@/components/welcome/preview';
import { todayKey } from '@/logic/dates';
import { dayInfo, streakCalc } from '@/logic/scoring';
import { sheetOptions } from '@/components/nav';
import { setDeviceIsPad, tr } from '@/i18n';

// "this iPhone" reads "this iPad" on an iPad.
setDeviceIsPad(Platform.OS === 'ios' && Platform.isPad);
import { ToastHost } from '@/components/ToastHost';
import { AppearanceLoader } from '@/data/appearance';
import { AppLockProvider } from '@/security/AppLock';
import { StoreProvider, useSetup, useStore } from '@/data/store';
import { migrateDb } from '@/db/schema';
import { NotificationRouter } from '@/notifications/NotificationRouter';
import { setupNotificationHandler } from '@/notifications/schedule';
import { SunProvider } from '@/sun/SunProvider';
import { useFriendStats } from '@/social/useFriendStats';
import { SyncProvider } from '@/sync/SyncProvider';
import { useOtaUpdates } from '@/updates/useOtaUpdates';
import { useWatchSync } from '@/watch/useWatchSync';
import { useWidgetSync } from '@/widgets/useWidgetSync';
import { colors, FONT_FILES, usePalette } from '@/theme/tokens';
import { PlusProvider } from '@/plus/Plus';
import { AppCover } from '@/components/AppCover';

SplashScreen.preventAutoHideAsync();
setupNotificationHandler();

/** Navigation colours for the current light/dark mode. */
function useNavTheme() {
  const dark = useColorScheme() !== 'light';
  const p = usePalette();
  const base = dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, background: p.bg, card: p.card, text: p.text, border: p.line2, primary: p.rose },
  };
}

/** Hide the splash once the data has loaded (or setup is needed), then play the short intro. */
function Ready() {
  const store = useStore();
  const ready = !!store;
  const { needsSetup } = useSetup();
  const [intro, setIntro] = useState(true);
  const endIntro = useCallback(() => setIntro(false), []);
  useEffect(() => {
    if (ready || needsSetup) SplashScreen.hideAsync();
  }, [ready, needsSetup]);
  // Today's plan for the opening screen (nothing changes it while the opening plays).
  const facts = useMemo<CoverFacts | undefined>(() => {
    if (!store) return undefined;
    const k = todayKey();
    const info = dayInfo(k, store.config, store.steps, store.days[k], k);
    const rituals =
      (['am', 'pm', 'health'] as const).filter((x) => info.slot[x].n).length +
      Object.values(info.extra).filter((z) => z.n).length;
    return { rituals, steps: info.total, streak: streakCalc(store.config, store.steps, store.days, k).cur };
  }, [store]);
  return intro ? (
    <Intro start={ready || needsSetup} name={store?.config.name || undefined} facts={facts} onDone={endIntro} />
  ) : null;
}

/** The app once set up; the setup flow for someone new. */
function Routes() {
  const { needsSetup } = useSetup();
  const preview = useSetupPreview();
  useWidgetSync();
  useWatchSync();
  useFriendStats();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!needsSetup}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" options={sheetOptions(tr('Profile'))} />
        <Stack.Screen name="ask" options={sheetOptions(tr('Ask Lune'))} />
        <Stack.Screen name="friends" options={sheetOptions(tr('Friends'))} />
        <Stack.Screen name="step/[id]" options={sheetOptions(tr('Step'))} />
        <Stack.Screen name="product/[id]" options={sheetOptions(tr('Product'))} />
        <Stack.Screen name="product/new" options={sheetOptions(tr('Add a product'))} />
        <Stack.Screen name="product/scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="checkin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="place" options={sheetOptions(tr('Location'), 0.6)} />
        <Stack.Screen name="celebrate" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="guide" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="themes" options={sheetOptions(tr('Themes'))} />
        <Stack.Screen name="report" options={sheetOptions(tr('Glow report'))} />
        <Stack.Screen name="program" options={sheetOptions(tr('Program'))} />
        <Stack.Screen
          name="search"
          options={{ presentation: 'modal', headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
        />
        <Stack.Screen
          name="scan"
          options={{
            presentation: 'formSheet',
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: 32,
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
        <Stack.Screen name="routine-new" options={sheetOptions(tr('Routine'))} />
        <Stack.Screen name="water" options={{ animation: 'none' }} />
        <Stack.Screen name="spf" options={{ animation: 'none' }} />
        <Stack.Screen name="plus" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
      </Stack.Protected>
      <Stack.Protected guard={needsSetup || preview}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const dark = useColorScheme() !== 'light';
  const theme = useNavTheme();
  const p = usePalette();
  useOtaUpdates();
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  // Keep the splash up until the fonts are in, so nothing flashes in the system font.
  if (!fontsLoaded && !fontError) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: p.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <SQLiteProvider databaseName="ritual.db" onInit={migrateDb}>
          <AppearanceLoader />
          <AppLockProvider>
            <StoreProvider>
              <PlusProvider>
                <SunProvider>
                  <NotificationRouter />
                  <SyncProvider>
                    <Routes />
                  </SyncProvider>
                  <ToastHost />
                  <Ready />
                  <AppCover />
                </SunProvider>
              </PlusProvider>
            </StoreProvider>
          </AppLockProvider>
        </SQLiteProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
