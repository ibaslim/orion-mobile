import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { SystemBarStrip } from '@/components/navigation/system-bar-strip';
import { PanelHost } from '@/components/ui/panel-host';
import { useScreenAnimation } from '@/hooks/use-screen-animation';
import { clearExports } from '@/services/report-export';

/**
 * Signed-in area. The main tabs live in (tabs); screens opened from them (security, preferences) are
 * stacked above the tabs, so the tab bar is hidden there and the back chevron returns to the tab.
 */
export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const screenAnimation = useScreenAnimation();
  // Exported reports can hold leaked data: none outlive the app's run or the session.
  useEffect(() => {
    clearExports();
    return clearExports;
  }, []);

  return (
    <PanelHost>
      <Stack
        screenOptions={{ headerShown: false, animation: screenAnimation }}
        // The tabs draw their own strip, behind the tab bar.
        screenLayout={({ children, route }) => (
          <View className="flex-1">
            {children}
            {route.name === '(tabs)' ? null : <SystemBarStrip />}
          </View>
        )}
      />
    </PanelHost>
  );
}
