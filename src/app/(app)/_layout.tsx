import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clearExports } from '@/services/report-export';

/**
 * Signed-in area. The main tabs live in (tabs); screens opened from them (security, preferences) are
 * stacked above the tabs, so the tab bar is hidden there and the back chevron returns to the tab.
 */
export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const insets = useSafeAreaInsets();

  // Exported reports can hold leaked data: none outlive the app's run or the session.
  useEffect(() => {
    clearExports();
    return clearExports;
  }, []);

  return (
    <View className="flex-1">
      <Stack screenOptions={{ headerShown: false }} />
      {Platform.OS === 'android' && insets.bottom > 0 ? (
        <View pointerEvents="none" className="absolute inset-x-0 bottom-0 bg-page" style={{ height: insets.bottom }} />
      ) : null}
    </View>
  );
}
