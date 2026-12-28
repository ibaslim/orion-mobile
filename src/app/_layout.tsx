import '@/global.css';

import { isRunningInExpoGo } from 'expo';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useUniwind } from 'uniwind';

import { Curtain } from '@/components/navigation/curtain';
import { ToastHost } from '@/components/ui/toast-host';
import { APP_FONTS } from '@/constants/fonts';
import { useNavigationTheme } from '@/hooks/use-navigation-theme';
import { useScreenAnimation } from '@/hooks/use-screen-animation';
import { useSessionStatus } from '@/hooks/use-session';
import { limitCurtain } from '@/lib/curtain';
import { restoreSession } from '@/services/api';
import { loadBranding } from '@/services/branding';
import { watchTenantAccess } from '@/services/tenant-access';
import { loadTenantDomain } from '@/services/tenant-domain';
import { loadThemePreference } from '@/services/theme';

// The phone's splash stays until the curtain, its copy inside the app, is drawn. The curtain then
// stays until the first screen is there, so nothing half-built is ever seen.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: false, duration: 1 });

/**
 * Expo Go doesn't report that it draws edge to edge, so KeyboardProvider would shrink the app to between
 * the phone's bars and leave white strips behind them. The app's own builds report it and need nothing.
 */
const EDGE_TO_EDGE = isRunningInExpoGo()
  ? { statusBarTranslucent: true, navigationBarTranslucent: true, preserveEdgeToEdge: true }
  : undefined;

/**
 * Guarded layout. Each group is a route only while its condition holds: the signed-in area when
 * there is a session, the auth screens when there is not. Signing in or out changes the condition,
 * and `redirectTo` takes the user straight to the other group (without it the router goes by way of
 * "/", an empty screen).
 */
export default function RootLayout() {
  // Only the status: the session itself changes with every refresh, which would redraw the whole app.
  const status = useSessionStatus();
  const { theme } = useUniwind();
  const navigationTheme = useNavigationTheme();
  const screenAnimation = useScreenAnimation();
  const [themeLoaded, setThemeLoaded] = useState(false);
  // If the font can't load, the app still opens, in the system font.
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);

  useEffect(() => {
    // The saved theme is applied before the first screen draws, so there is no flash of the wrong one.
    loadThemePreference().finally(() => setThemeLoaded(true));
    // Follows the session from the start, so the restored one gets its tenant data too.
    const stopTenantAccess = watchTenantAccess();
    // The stored token must go to the server that issued it, so its domain is known first. The tenant's
    // saved look comes with it, before anything is drawn.
    void loadTenantDomain().then(loadBranding).finally(restoreSession);
    return stopTenantAccess;
  }, []);

  // Nothing is built until the font, the theme and the stored session are restored, so a signed-in user never sees sign-in first.
  const ready = (fontsLoaded || !!fontError) && themeLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) limitCurtain();
  }, [ready]);

  const signedIn = status === 'signed_in';

  return (
    // KeyboardProvider tracks the keyboard for FormScrollView (keeps focused fields above it).
    // ToastHost sits above the stack so toasts show on every screen (toast from @/services/toast).
    <KeyboardProvider {...EDGE_TO_EDGE}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {ready ? (
          // No native headers: each screen draws its own.
          <Stack screenOptions={{ headerShown: false, animation: screenAnimation }}>
            {/* "/" only redirects, so it is shown whichever group is open. */}
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            {/* Legal pages open from sign-in and from the Profile tab, so they sit outside both guards. */}
            <Stack.Screen name="legal/terms" />
            <Stack.Screen name="legal/privacy" />
            <Stack.Protected guard={signedIn} redirectTo="/login">
              <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn} redirectTo="/home">
              <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
            </Stack.Protected>
          </Stack>
        ) : null}
        <Curtain />
        <ToastHost />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
