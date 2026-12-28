import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

/** Opens a search's filters, beside its search bar. A small count shows how many are set. */
export function FilterButton({
  count,
  onPress,
  plain = false,
}: {
  count: number;
  onPress: () => void;
  /** The icon alone, without a box, for a header. */
  plain?: boolean;
}) {
  const box = plain
    ? 'size-10 rounded-full'
    : `size-12 rounded-xl border bg-field ${count ? 'border-primary' : 'border-field-border'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `Filters, ${count} set` : 'Filters'}
      onPress={onPress}
      className={`items-center justify-center active:bg-surface-muted ${box}`}>
      <Icon icon={ICONS.filter} size={20} tone={count ? 'primary' : plain ? 'default' : 'field'} />
      {count ? (
        <View
          pointerEvents="none"
          accessible={false}
          className={`absolute min-w-5 ${plain ? '-right-0.5 -top-0.5' : '-right-1.5 -top-1.5'} items-center rounded-full bg-primary px-1`}>
          <Text className="text-[11px] font-semibold leading-5 text-on-primary">{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
