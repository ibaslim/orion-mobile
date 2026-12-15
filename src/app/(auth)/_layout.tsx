import { Stack } from 'expo-router';
import { View } from 'react-native';

import { ThreatMapBackground } from '@/components/auth/threat-map-background';

/** Opens on sign-in when the group is shown. */
export const unstable_settings = { anchor: 'login' };

/**
 * Sign-in, sign-up and recovery screens. The background lives here rather than in each screen, so
 * it stays still while screens change; only the content fades between them. Each screen draws its
 * own header, so the native one is off.
 */
export default function AuthLayout() {
  return (
    <View className="flex-1 bg-slate-50 dark:bg-slate-950">
      <ThreatMapBackground />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
    </View>
  );
}
