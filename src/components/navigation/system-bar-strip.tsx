import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Page colour behind Android's see-through navigation buttons, so content doesn't show under them. */
export function SystemBarStrip() {
  const insets = useSafeAreaInsets();
  if (Platform.OS !== 'android' || insets.bottom === 0) return null;
  return <View pointerEvents="none" className="absolute inset-x-0 bottom-0 bg-page" style={{ height: insets.bottom }} />;
}
