import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useSession } from '@/hooks/use-session';

/** Only a route for "/": sends the user to the signed-in area or to sign in. */
export default function Index() {
  const session = useSession();

  // Blank while the stored session is being restored at launch.
  if (session.status === 'loading') return <View className="flex-1 bg-slate-50 dark:bg-slate-950" />;
  return <Redirect href={session.status === 'signed_in' ? '/home' : '/login'} />;
}
