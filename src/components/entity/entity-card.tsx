import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Pulse } from '@/components/ui/pulse';
import { Text } from '@/components/ui/text';
import type { Entity, EntityFact, FactTone } from '@/utils/entity';

const TONES: Record<FactTone, string> = { danger: 'text-danger', warning: 'text-fall', muted: 'text-content-muted' };

/** The text colour of a fact's value. */
export const factColour = (tone?: FactTone) => (tone ? TONES[tone] : 'text-content');

/** A line of a table card: 46 high, with a rule above every one but the first. */
export function TableRow({ label, first, children }: { label: string; first: boolean; children: ReactNode }) {
  return (
    <View className={`flex-row items-center gap-4 py-2.5 ${first ? 'min-h-[46px]' : 'min-h-[47px] border-t border-border'}`}>
      <Text className="text-sm text-content-muted">{label}</Text>
      {children}
    </View>
  );
}

/** A result as labels and values, from Software Scanner's Figma design. */
function TableCard({ rows, onPress }: { rows: EntityFact[]; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rows.map(({ label, value }) => `${label}: ${value}`).join(', ')}
      accessibilityHint="Opens the full record"
      onPress={onPress}
      className="rounded-2xl bg-surface px-4 py-1 active:bg-sky-100 dark:active:bg-surface-muted">
      {rows.map(({ label, value, tone }, index) => (
        <TableRow key={label} label={label} first={index === 0}>
          <Text numberOfLines={2} className={`flex-1 text-right text-sm font-semibold ${factColour(tone)}`}>
            {value}
          </Text>
        </TableRow>
      ))}
    </Pressable>
  );
}

/** One Entity Lookup result: its name, what it is, and its status and detail when the record has them. */
export function EntityCard({ entity, onPress }: { entity: Entity; onPress: () => void }) {
  const { name, kind, status, detail, changed, rows } = entity;
  if (rows) return <TableCard rows={rows} onPress={onPress} />;
  const place = [status?.label, detail].filter(Boolean).join(' · ');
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
export function EntityCardPlaceholder({ rows }: { rows?: readonly string[] }) {
  if (rows) {
    return (
      <View accessible={false} className="rounded-2xl bg-surface px-4 py-1">
        {rows.map((label, index) => (
          <TableRow key={label} label={label} first={index === 0}>
            <Pulse className="flex-1 items-end">
              <View className={`h-3 rounded bg-surface-muted ${index % 2 ? 'w-1/3' : 'w-1/2'}`} />
            </Pulse>
          </TableRow>
        ))}
      </View>
    );
  }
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
