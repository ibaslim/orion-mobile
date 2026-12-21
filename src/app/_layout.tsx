import '@/global.css';

import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useUniwind } from 'uniwind';

import { ToastHost } from '@/components/ui/toast-host';
import { APP_FONTS } from '@/constants/fonts';
import { useNavigationTheme } from '@/hooks/use-navigation-theme';
import { useSession } from '@/hooks/use-session';
import { restoreSession } from '@/services/api';
import { watchTenantAccess } from '@/services/tenant-access';
import { loadThemePreference } from '@/services/theme';

/**
 * Guarded layout. Each group is a route only while its condition holds: the signed-in area when
 * there is a session, the auth screens when there is not. Signing in or out changes the condition,
 * and the router moves to the group that is still allowed.
 */
export default function RootLayout() {
  const session = useSession();
  const { theme } = useUniwind();
  const navigationTheme = useNavigationTheme();
  const [themeLoaded, setThemeLoaded] = useState(false);
  // If the font can't load, the app still opens, in the system font.
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);

  useEffect(() => {
    // The saved theme is applied before the first screen draws, so there is no flash of the wrong one.
    loadThemePreference().finally(() => setThemeLoaded(true));
    // Follows the session from the start, so the restored one gets its tenant data too.
    const stopTenantAccess = watchTenantAccess();
    void restoreSession();
    return stopTenantAccess;
  }, []);

  // Nothing is shown until the font, the theme and the stored session are restored, so a signed-in user never sees sign-in first.
  if (!(fontsLoaded || fontError) || !themeLoaded || session.status === 'loading') return <View className="flex-1 bg-page" />;

  const signedIn = session.status === 'signed_in';

  return (
    // KeyboardProvider tracks the keyboard for FormScrollView (keeps focused fields above it).
    // ToastHost sits above the stack so toasts show on every screen (toast from @/services/toast).
    <KeyboardProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {/* No native headers: each screen draws its own. */}
        <Stack screenOptions={{ headerShown: false }}>
          {/* "/" only redirects, so it is shown whichever group is open. */}
          <Stack.Screen name="index" />
          {/* Legal pages open from sign-in and from the Account tab, so they sit outside both guards. */}
          <Stack.Screen name="legal/terms" />
          <Stack.Screen name="legal/privacy" />
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
        <ToastHost />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
