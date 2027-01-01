import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleHeader } from '@/components/navigation/menu-header';
import { Text } from '@/components/ui/text';
import { plannedItem } from '@/constants/menu';

/** Opened by the side menu's items and Profile's rows that aren't built yet. */
export default function PlannedScreen() {
  const insets = useSafeAreaInsets();
  const { item } = useLocalSearchParams<{ item?: string }>();
  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <ModuleHeader title={plannedItem(item)?.title ?? 'Not found'} />
      <Text className="px-5 pt-2 text-base font-medium text-content-muted">Not built yet.</Text>
    </View>
  );
}
