import { Stack } from 'expo-router';
import { View } from 'react-native';

import { useScreenAnimation } from '@/hooks/use-screen-animation';

/** Opens on sign-in when the group is shown. */
export const unstable_settings = { anchor: 'login' };

/**
 * Sign-in, sign-up and recovery screens, on a plain background as in the Figma design. Each screen has
 * its own solid copy of it, so one slides over the other without the two texts showing through. Each
 * screen draws its own header, so the native one is off.
 */
export default function AuthLayout() {
  const animation = useScreenAnimation();
  return (
    <Stack
      screenOptions={{ headerShown: false, animation }}
      screenLayout={({ children }) => <View className="flex-1 bg-white dark:bg-slate-950">{children}</View>}>
      {/* Reached by replacing the code screen, but it is a step forward. */}
      <Stack.Screen name="update-password" options={{ animationTypeForReplace: 'push' }} />
    </Stack>
  );
}
