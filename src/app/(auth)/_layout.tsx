import { Stack } from 'expo-router';
import { View } from 'react-native';

/** Opens on sign-in when the group is shown. */
export const unstable_settings = { anchor: 'login' };

/**
 * Sign-in, sign-up and recovery screens, on a plain background as in the Figma design. It lives here
 * rather than in each screen, so only the content fades between them. Each screen draws its own
 * header, so the native one is off.
 */
export default function AuthLayout() {
  return (
    <View className="flex-1 bg-white dark:bg-slate-950">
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
