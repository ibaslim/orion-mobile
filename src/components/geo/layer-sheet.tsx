import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

type LayerSheetProps<K extends string> = {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: readonly { key: K; label: string }[];
  chosen: ReadonlySet<K>;
  /** Left out until they are known. */
  counts?: Readonly<Partial<Record<K, number>>>;
  /** How the option looks on the map. */
  marker: (key: K) => ReactNode;
  onToggle: (key: K) => void;
  onClear: () => void;
  onSelectAll: () => void;
  /** Above the options. */
  children?: ReactNode;
};

/** What one of the map's layers shows, with how many there are of each. Choices show on the map at once. */
export function LayerSheet<K extends string>({
  visible,
  onClose,
  title,
  options,
  chosen,
  counts,
  marker,
  onToggle,
  onClear,
  onSelectAll,
  children,
}: LayerSheetProps<K>) {
  return (
    <Sheet
      keepBuilt
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button label="Clear all" variant="secondary" disabled={chosen.size === 0} onPress={onClear} />
          </View>
          <View className="flex-1">
            <Button
              label="Select all"
              variant="secondary"
              disabled={chosen.size === options.length}
              onPress={onSelectAll}
            />
          </View>
        </View>
      }>
      <ScrollView contentContainerClassName="px-6 pb-2">
        {children}
        {options.map(({ key, label }) => {
          const checked = chosen.has(key);
          return (
            <Pressable
              key={key}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked }}
              onPress={() => onToggle(key)}
              className="min-h-12 flex-row items-center gap-3 active:opacity-60">
              {marker(key)}
              <Text className="flex-1 text-base text-content">{label}</Text>
              {counts ? (
                <Text className="text-sm text-content-muted">{(counts[key] ?? 0).toLocaleString('en-US')}</Text>
              ) : null}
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
