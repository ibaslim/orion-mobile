import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { SearchBar } from '@/components/search/search-bar';
import { groupThousands } from '@/components/search/section-chips';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { domainsIn, type SearchResult } from '@/utils/search-results';

/**
 * The web's Domain Index, the sidebar beside its stealer logs: every domain named by the records
 * loaded so far, in a searchable sheet. Here tapping one searches it.
 */
export function DomainIndex({ results, onSelect }: { results: SearchResult[]; onSelect: (domain: string) => void }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const domains = domainsIn(results);
  if (domains.length === 0) return null;

  const wanted = filter.trim().toLowerCase();
  const shown = wanted ? domains.filter((domain) => domain.includes(wanted)) : domains;
  const count = `${groupThousands(domains.length)} ${domains.length === 1 ? 'domain' : 'domains'}`;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Domain index, ${count}`}
        onPress={() => {
          setFilter('');
          setOpen(true);
        }}
        className="min-h-12 flex-row items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 active:bg-surface-muted">
        <Text className="text-[15px] font-medium text-content">Domain index</Text>
        <View className="flex-row items-center gap-1">
          <Text className="text-[13px] text-content-muted">{count}</Text>
          <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
        </View>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Domain index" size="tall">
        <View className="gap-3 px-6 pb-2 pt-1">
          <Text className="text-sm leading-5 text-content-muted">
            Found in the records loaded so far. Tap a domain to search it.
          </Text>
          <SearchBar
            value={filter}
            onChangeText={setFilter}
            onSubmit={setFilter}
            onClear={() => setFilter('')}
            placeholder="Find a domain"
          />
        </View>
        <FlatList
          data={shown}
          keyExtractor={(domain) => domain}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerClassName="px-6"
          className="flex-1"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Search ${item}`}
              onPress={() => {
                setOpen(false);
                onSelect(item);
              }}
              className="min-h-12 justify-center border-b border-border active:opacity-60">
              <Text numberOfLines={1} className="font-mono text-sm text-content">
                {item}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text className="pt-4 text-sm text-content-muted">No domains found</Text>}
        />
      </Sheet>
    </>
  );
}
