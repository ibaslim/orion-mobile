import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';

/** The last searches; tapping one runs it again. */
export function RecentSearches({
  searches,
  onSelect,
  onClear,
}: {
  searches: readonly string[];
  onSelect: (query: string) => void;
  onClear: () => void;
}) {
  if (searches.length === 0) return null;

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between px-1">
        <Text accessibilityRole="header" className="text-xs font-semibold tracking-wide text-content-muted">
          RECENT
        </Text>
        <Text
          accessibilityRole="button"
          accessibilityLabel="Clear recent searches"
          onPress={onClear}
          className="py-1 text-sm font-medium text-sky-700 dark:text-sky-400">
          Clear
        </Text>
      </View>
      <View className="rounded-2xl border border-border bg-surface px-2">
        {searches.map((query, index) => (
          <Pressable
            key={query}
            accessibilityRole="button"
            accessibilityLabel={`Search ${query}`}
            onPress={() => onSelect(query)}
            className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 active:bg-surface-muted ${index > 0 ? 'border-t border-border' : ''}`}>
            <Icon icon={ICONS.recent} size={18} tone="muted" />
            <Text numberOfLines={1} className="flex-1 text-[15px] text-content">
              {query}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
