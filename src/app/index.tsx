import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';

import { LogoMark } from '@/components/logo-mark';
import { Button } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';
import { logout } from '@/services/auth';

export default function Index() {
  const session = useSession();

  // Blank while the stored session is being restored at launch.
  if (session.status === 'loading') return <View className="flex-1 bg-slate-50 dark:bg-slate-950" />;
  if (session.status === 'signed_out') return <Redirect href="/login" />;

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-slate-50 px-6 dark:bg-slate-950">
      <LogoMark size={96} />
      <Text className="text-center text-slate-700 dark:text-slate-300">
        Signed in as <Text className="font-semibold text-sky-600">{session.session.username}</Text>
      </Text>
      <View className="w-full max-w-xs">
        {/* Clears the session first, so this screen redirects to sign in straight away. */}
        <Button label="Sign out" variant="secondary" onPress={() => void logout()} />
      </View>
    </View>
  );
}
