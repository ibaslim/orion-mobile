import { Pressable } from 'react-native';

import { Text } from '@/components/ui/text';
import type { SearchSection } from '@/hooks/use-consolidated-search';

/** A count with its thousands grouped (28,257), the same everywhere. */
export const groupThousands = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The count a section can honestly show: the server gives pages, not totals. */
export function sectionCount(section: SearchSection): string {
  if (section.total !== undefined) return groupThousands(Math.max(section.total, section.results.length));
  const loaded = groupThousands(section.results.length);
  return section.page < section.pageCount ? `${loaded}+` : loaded;
}

/** A rounded choice; the selected one is filled with the accent. */
export function Chip({ label, count, selected, onPress }: { label: string; count?: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 ${selected ? 'border-primary bg-primary' : 'border-border bg-surface active:bg-surface-muted'}`}>
      <Text className={`text-sm font-medium ${selected ? 'text-on-primary' : 'text-content'}`}>{label}</Text>
      {count ? (
        <Text className={`text-sm ${selected ? 'text-on-primary' : 'text-content-muted'}`}>{count}</Text>
      ) : null}
    </Pressable>
  );
}
