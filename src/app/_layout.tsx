import '@/global.css';

import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useUniwind } from 'uniwind';

import { ToastHost } from '@/components/ui/toast-host';
import { useNavigationTheme } from '@/hooks/use-navigation-theme';
import { restoreSession } from '@/services/api';
import { loadThemePreference } from '@/services/theme';

export default function RootLayout() {
  const { theme } = useUniwind();
  const navigationTheme = useNavigationTheme();
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    // The saved theme is applied before the first screen draws, so there is no flash of the wrong one.
    loadThemePreference().finally(() => setThemeLoaded(true));
    void restoreSession();
  }, []);

  if (!themeLoaded) return <View className="flex-1 bg-page" />;

  return (
    // KeyboardProvider tracks the keyboard for FormScrollView (keeps focused fields above it).
    // ToastHost sits above the stack so toasts show on every screen (toast from @/services/toast).
    <KeyboardProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {/* No native headers: each screen draws its own. */}
        <Stack screenOptions={{ headerShown: false }} />
        <ToastHost />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
