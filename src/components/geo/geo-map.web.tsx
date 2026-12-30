import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { GEO_FENCING } from '@/constants/modules';

/** The map library is native only; without this file it would break the web bundle. */
export function GeoMap() {
  return (
    <View className="flex-1 items-center justify-center">
      <EmptyState icon={GEO_FENCING.icon} title="Not available here" description="Open the map in the mobile app." />
    </View>
  );
}
