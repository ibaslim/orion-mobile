import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useSessionStatus } from '@/hooks/use-session';

/** Only a route for "/": sends the user to the signed-in area or to sign in. */
export default function Index() {
  const status = useSessionStatus();

  // Blank while the stored session is being restored at launch.
  if (status === 'loading') return <View className="flex-1 bg-page" />;
  return <Redirect href={status === 'signed_in' ? '/home' : '/login'} />;
}
