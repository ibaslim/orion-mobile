import { useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleHeader } from '@/components/navigation/menu-header';
import { FilterChips } from '@/components/search/active-filters';
import { DomainIndex } from '@/components/search/domain-index';
import { FilterButton } from '@/components/search/filter-button';
import { ResultCardPlaceholder, ResultRow } from '@/components/search/result-card';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchBar } from '@/components/search/search-bar';
import { SearchFilterSheet } from '@/components/search/search-filter-sheet';
import { LoadMoreFooter, SectionHeading } from '@/components/search/search-results';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { NO_FILTERS, STEALER_FILTERS, type IocFilters, type SearchFilters } from '@/constants/search-filters';
import type { SearchSection } from '@/hooks/use-consolidated-search';
import { useResultWindow } from '@/hooks/use-result-window';
import { useStealerSearch } from '@/hooks/use-stealer-search';
import { getErrorMessage } from '@/services/api';
import { canFilterStealers, isCardQuery } from '@/services/search';
import { filterChips } from '@/utils/search-filters';
import { searchTerms, type SearchResult } from '@/utils/search-results';

const keyOf = (result: SearchResult) => result.id;

const CARD_TABS = [
  { value: 'all', label: 'All' },
  { value: 'fullBin', label: 'Full BIN' },
] as const;

function RowGap() {
  return <View className="h-3" />;
}

/** The search filters holding these IOC filters, as the shared sheet and chips read them. */
const asSearchFilters = (ioc: IocFilters): SearchFilters => ({ ...NO_FILTERS, ioc });

/**
 * Stealerlogs (the web's Stealer logs page): every leaked login as soon as it opens, then searched
 * with the same field syntax, query builder and cards as Home's IOC tab. It adds what the web's page
 * has: the password scheme filter, full card numbers, and the index of domains found.
 */
export function StealerScreen() {
  const { query, filters, data, error, loading, moreFailed, search, loadMore } = useStealerSearch();
  const [text, setText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const { list, rows, shown, moreStored, scrolledDown, loadNext, scrollToTop, listProps } = useResultWindow({
    listKey: data ? JSON.stringify([query, filters]) : '',
    stored: data?.results ?? [],
    hasMore: data?.hasMore ?? false,
    busy: loading,
    failed: moreFailed,
    onFetch: () => void loadMore(),
  });

  const chips = filterChips(asSearchFilters(filters), 'ioc');
  const terms = searchTerms(query);
  const narrowed = chips.length > 0 || filters.stealer !== 'all' || filters.fullBin;

  const run = (next: string, withFilters: IocFilters = filters) => {
    Keyboard.dismiss();
    setText(next);
    search(next, {
      ...withFilters,
      // A tab bar that doesn't apply to this search isn't shown, so it mustn't narrow it unseen.
      stealer: canFilterStealers(next) ? withFilters.stealer : 'all',
      fullBin: withFilters.fullBin && isCardQuery(next),
    });
  };

  const section: SearchSection | undefined =
    data && data.results.length > 0
      ? { key: 'stealer_model', title: 'Stealerlogs', heading: query ? 'Results' : 'All stealer logs', ...data }
      : undefined;

  const header = (
    <View className="gap-5 pb-3">
      <View className="gap-3">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <SearchBar
              value={text}
              onChangeText={setText}
              onSubmit={(next) => run(next)}
              // Clearing a search goes back to the whole list; clearing unsent text changes nothing else.
              onClear={() => (query ? run('') : setText(''))}
              placeholder="Email, domain, IP or username"
              allowEmpty
            />
          </View>
          <FilterButton count={chips.length} onPress={() => setFiltersOpen(true)} />
        </View>
        {canFilterStealers(query) ? (
          <Tabs
            options={STEALER_FILTERS}
            value={filters.stealer}
            scroll
            onChange={(stealer) => run(text.trim(), { ...filters, stealer })}
          />
        ) : null}
        {isCardQuery(query) ? (
          <Tabs
            options={CARD_TABS}
            value={filters.fullBin ? 'fullBin' : 'all'}
            onChange={(value) => run(text.trim(), { ...filters, fullBin: value === 'fullBin' })}
          />
        ) : null}
        <FilterChips
          chips={chips.map(({ id, label, without }) => ({ id, label, onRemove: () => run(text.trim(), without.ioc) }))}
        />
      </View>

      {loading ? (
        <View accessibilityLabel="Loading stealer logs" className="gap-3">
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
        </View>
      ) : null}

      {error ? (
        <Appear className="gap-4 rounded-2xl border border-border bg-surface p-5">
          <View className="gap-1">
            <Text className="text-base font-semibold text-content">Couldn’t load stealer logs</Text>
            <Text className="text-sm leading-5 text-content-muted">{getErrorMessage(error)}</Text>
          </View>
          <Button label="Try again" variant="secondary" onPress={() => search(query, filters, { fresh: true })} />
        </Appear>
      ) : null}

      {data && !section ? (
        <Appear className="gap-1 px-1 pt-4">
          <Text className="text-base font-semibold text-content">
            No stealer logs
            {query ? ` for “${query}”` : ''}
            {narrowed ? ' with these filters' : ''}
          </Text>
          <Text className="text-sm leading-5 text-content-muted">
            {narrowed
              ? 'Remove a filter or widen the dates.'
              : query
                ? 'Check the spelling, or build a search by field in the filters.'
                : 'Pull down to check again.'}
          </Text>
        </Appear>
      ) : null}

      {section ? (
        <Appear className="gap-5">
          <DomainIndex results={section.results} onSelect={(domain) => run(`m_domain:${domain}`)} />
          <SectionHeading section={section} />
        </Appear>
      ) : null}
    </View>
  );

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <ModuleHeader title="Stealerlogs" />
      <FlatList
        ref={list}
        data={rows}
        {...listProps}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <ResultRow index={index} result={item} terms={terms} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        ListFooterComponent={
          section ? (
            <View className="pt-3">
              <LoadMoreFooter
                section={section}
                shown={shown}
                hasMore={moreStored || section.hasMore}
                failed={moreFailed}
                onRetry={() => loadNext({ retry: true })}
              />
            </View>
          ) : undefined
        }
        refreshing={false}
        onRefresh={() => search(query, filters, { fresh: true })}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
      />
      <ScrollTopButton visible={scrolledDown} bottom={insets.bottom + 16} onPress={scrollToTop} />
      <SearchFilterSheet
        visible={filtersOpen}
        mode="ioc"
        title="Stealerlogs filters"
        passwordScheme
        filters={asSearchFilters(filters)}
        query={text}
        onClose={() => setFiltersOpen(false)}
        onApply={(next, built) => {
          setFiltersOpen(false);
          run(built ?? text.trim(), next.ioc);
        }}
      />
    </View>
  );
}
