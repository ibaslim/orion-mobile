import { Pressable, ScrollView } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { SearchFilters } from '@/constants/search-filters';
import type { SearchMode } from '@/services/search';
import { filterChips } from '@/utils/search-filters';

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Remove filter ${label}`}
      onPress={onRemove}
      className="max-w-64 flex-row items-center gap-1.5 rounded-full border border-border bg-surface py-1.5 pl-3 pr-2 active:bg-surface-muted">
      <Text numberOfLines={1} className="shrink text-sm text-content">
        {label}
      </Text>
      <Icon icon={ICONS.close} size={14} tone="muted" />
    </Pressable>
  );
}

/** Filters in use, one chip each; tapping a chip removes that filter. Nothing when none are set. */
export function FilterChips({ chips }: { chips: readonly { id: string; label: string; onRemove: () => void }[] }) {
  if (chips.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Filters in use"
      // Bleeds to the screen edges, like the section chips.
      className="-mx-5"
      contentContainerClassName="gap-2 px-5">
      {chips.map((chip) => (
        <FilterChip key={chip.id} label={chip.label} onRemove={chip.onRemove} />
      ))}
    </ScrollView>
  );
}

/** The filters in use on a search of this mode. */
export function ActiveFilters({
  filters,
  mode,
  onChange,
}: {
  filters: SearchFilters;
  mode: SearchMode;
  onChange: (filters: SearchFilters) => void;
}) {
  return (
    <FilterChips
      chips={filterChips(filters, mode).map(({ id, label, without }) => ({
        id,
        label,
        onRemove: () => onChange(without),
      }))}
    />
  );
}
