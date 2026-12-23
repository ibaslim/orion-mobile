import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

/** Opens a search's filters, beside its search bar. A small count shows how many are set. */
export function FilterButton({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `Filters, ${count} set` : 'Filters'}
      onPress={onPress}
      className={`size-12 items-center justify-center rounded-xl border active:bg-surface-muted ${count ? 'border-primary bg-field' : 'border-field-border bg-field'}`}>
      <Icon icon={ICONS.filter} size={20} tone={count ? 'primary' : 'field'} />
      {count ? (
        <View
          pointerEvents="none"
          accessible={false}
          className="absolute -right-1.5 -top-1.5 min-w-5 items-center rounded-full bg-primary px-1">
          <Text className="text-[11px] font-semibold leading-5 text-on-primary">{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
