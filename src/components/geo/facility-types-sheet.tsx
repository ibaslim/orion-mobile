import { Pressable, ScrollView, View } from 'react-native';

import { FacilityDot } from '@/components/geo/facility-dot';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { FACILITY_TYPES } from '@/constants/facilities';
import { ICONS } from '@/constants/icons';
import {
  showAllFacilityTypes,
  showFacilityTypes,
  toggleFacilityType,
  type FacilitiesState,
} from '@/services/facilities';

type FacilityTypesSheetProps = {
  visible: boolean;
  onClose: () => void;
  state: Pick<FacilitiesState, 'types' | 'counts'>;
};

/** Which facilities the map shows, with how many there are of each. Choices show on the map at once. */
export function FacilityTypesSheet({ visible, onClose, state: { types, counts } }: FacilityTypesSheetProps) {
  return (
    <Sheet
      keepBuilt
      visible={visible}
      onClose={onClose}
      title="Facilities"
      footer={
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label="Clear all"
              variant="secondary"
              disabled={types.size === 0}
              onPress={() => showFacilityTypes([])}
            />
          </View>
          <View className="flex-1">
            <Button
              label="Select all"
              variant="secondary"
              disabled={types.size === FACILITY_TYPES.length}
              onPress={showAllFacilityTypes}
            />
          </View>
        </View>
      }>
      <ScrollView contentContainerClassName="px-6 pb-2">
        {FACILITY_TYPES.map(({ key, label }) => {
          const checked = types.has(key);
          return (
            <Pressable
              key={key}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked }}
              onPress={() => toggleFacilityType(key)}
              className="min-h-12 flex-row items-center gap-3 active:opacity-60">
              <FacilityDot type={key} />
              <Text className="flex-1 text-base text-content">{label}</Text>
              <Text className="text-sm text-content-muted">{(counts[key] ?? 0).toLocaleString('en-US')}</Text>
              <View
                className={`size-6 items-center justify-center rounded-md border ${checked ? 'border-primary bg-primary' : 'border-field-border bg-field'}`}>
                {checked ? <Icon icon={ICONS.tick} size={16} tone="onPrimary" /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}
