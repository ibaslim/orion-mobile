import { Pressable, View } from 'react-native';

import { Pulse } from '@/components/ui/pulse';
import { Text } from '@/components/ui/text';
import type { Entity } from '@/utils/entity';

/** One Wanted List result: its name, what it is, and its status and country when the record has them. */
export function EntityCard({ entity, onPress }: { entity: Entity; onPress: () => void }) {
  const { name, kind, status, country, changed } = entity;
  const place = [status?.label, country].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, kind, place, changed && `changed ${changed}`].filter(Boolean).join(', ')}
      accessibilityHint="Opens the full record"
      onPress={onPress}
      className="gap-1 rounded-2xl bg-surface p-4 active:bg-sky-100 dark:active:bg-surface-muted">
      <View className="flex-row items-baseline gap-3">
        <Text numberOfLines={2} className="flex-1 text-base font-semibold text-content">
          {name}
        </Text>
        {changed ? <Text className="text-[13px] text-content-muted">{changed}</Text> : null}
      </View>
      {kind ? <Text className="text-sm text-content-muted">{kind}</Text> : null}
      {place ? (
        <View className="flex-row items-center gap-2">
          {status ? (
            <View
              className={`size-[7px] rounded-full ${status.active ? 'bg-emerald-700 dark:bg-emerald-400' : 'bg-slate-400'}`}
            />
          ) : null}
          <Text numberOfLines={1} className="flex-1 text-[13px] text-content-muted">
            {place}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Where a result will be, while searching. */
export function EntityCardPlaceholder() {
  return (
    <View accessible={false} className="rounded-2xl bg-surface p-4">
      <Pulse className="gap-2.5">
        <View className="h-4 w-1/2 rounded bg-surface-muted" />
        <View className="h-3 w-2/5 rounded bg-surface-muted" />
        <View className="h-3 w-1/3 rounded bg-surface-muted" />
      </Pulse>
    </View>
  );
}
