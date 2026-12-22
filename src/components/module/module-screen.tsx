import { useRef, useState } from 'react';
import { FlatList, Keyboard, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleHeader } from '@/components/navigation/menu-header';
import { FilterChips } from '@/components/search/active-filters';
import { FilterButton } from '@/components/search/filter-button';
import { ModuleFilterSheet } from '@/components/module/module-filter-sheet';
import { ResultCardPlaceholder, ResultRow } from '@/components/search/result-card';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchBar } from '@/components/search/search-bar';
import { LoadMoreFooter, SectionHeading } from '@/components/search/search-results';
import { SuggestionList } from '@/components/search/suggestion-list';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import type { ModuleFilters } from '@/constants/module-filters';
import { moduleAt, type ReportModule } from '@/constants/report-modules';
import type { SearchSection } from '@/hooks/use-consolidated-search';
import { useModuleSearch } from '@/hooks/use-module-search';
import { useSearchSuggestions } from '@/hooks/use-search-suggestions';
import { getErrorMessage } from '@/services/api';
import { moduleFilterChips, withSection } from '@/utils/search-filters';
import type { SearchResult } from '@/utils/search-results';

const keyOf = (result: SearchResult) => result.id;

function RowGap() {
  return <View className="h-3" />;
}

/**
 * A report module's screen (spec §7.1), as the web's result pages: its records, listed as soon as it
 * opens, with a search bar and the web's filters. Opened from the side menu. A card opens its
 * full report.
 */
export function ModuleScreen({ module }: { module: ReportModule }) {
  const { query, filters, data, error, loading, moreFailed, search, loadMore } = useModuleSearch(module);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);
  const list = useRef<FlatList<SearchResult>>(null);
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const suggestions = useSearchSuggestions(text, typing && text.trim() !== query);
  /** The module as its open tab has it. */
  const current = moduleAt(module, filters.section);
  const chips = moduleFilterChips(current, filters);

  const run = (next: string, withFilters: ModuleFilters = filters) => {
    Keyboard.dismiss();
    setText(next);
    search(next, withFilters);
  };

  const section: SearchSection | undefined =
    data && data.results.length > 0
      ? { key: current.section, title: module.title, heading: query ? 'Results' : current.heading, ...data }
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
              placeholder={module.placeholder}
              allowEmpty
              onFocusChange={setTyping}
            />
          </View>
          <FilterButton count={chips.length} onPress={() => setFiltersOpen(true)} />
        </View>
        {module.sections ? (
          <Tabs
            options={module.sections}
            value={filters.section}
            scroll={module.sections.length > 4}
            onChange={(next) => run(text.trim(), withSection(module, filters, next))}
          />
        ) : null}
        <FilterChips
          chips={chips.map(({ id, label, without }) => ({ id, label, onRemove: () => run(text.trim(), without) }))}
        />
      </View>
      <SuggestionList suggestions={suggestions} typed={text} onSelect={(next) => run(next)} />

      {loading ? (
        <View accessibilityLabel={`Loading ${current.noun}`} className="gap-3">
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
        </View>
      ) : null}

      {error ? (
        <Appear className="gap-4 rounded-2xl border border-border bg-surface p-5">
          <View className="gap-1">
            <Text className="text-base font-semibold text-content">Couldn’t load {current.noun}</Text>
            <Text className="text-sm leading-5 text-content-muted">{getErrorMessage(error)}</Text>
          </View>
          <Button label="Try again" variant="secondary" onPress={() => search(query, filters, { fresh: true })} />
        </Appear>
      ) : null}

      {data && !section ? (
        <Appear className="gap-1 px-1 pt-4">
          <Text className="text-base font-semibold text-content">
            No {current.noun}
            {query ? ` for “${query}”` : ''}
            {chips.length ? ' with these filters' : ''}
          </Text>
          <Text className="text-sm leading-5 text-content-muted">
            {chips.length
              ? 'Remove a filter or widen the dates.'
              : query
                ? 'Try a different spelling or fewer words.'
                : 'Pull down to check again.'}
          </Text>
        </Appear>
      ) : null}

      {section ? (
        <Appear>
          <SectionHeading section={section} />
        </Appear>
      ) : null}
    </View>
  );

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <ModuleHeader title={module.title} />
      <FlatList
        ref={list}
        data={data?.results ?? []}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <ResultRow index={index} result={item} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        ListFooterComponent={
          section ? (
            <View className="pt-3">
              <LoadMoreFooter
                section={section}
                shown={section.results.length}
                hasMore={section.hasMore}
                failed={moreFailed}
                onRetry={() => void loadMore()}
              />
            </View>
          ) : undefined
        }
        // After a failure the footer offers "Try again" instead of asking on its own.
        onEndReached={() => {
          if (!moreFailed) void loadMore();
        }}
        onEndReachedThreshold={0.6}
        onScroll={(event) => {
          const down = event.nativeEvent.contentOffset.y > screenHeight * 1.5;
          // Only crossing the line re-renders, not every scroll event.
          if (down !== scrolledDown) setScrolledDown(down);
        }}
        scrollEventThrottle={100}
        refreshing={false}
        onRefresh={() => search(query, filters, { fresh: true })}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
      />
      <ScrollTopButton
        visible={scrolledDown}
        bottom={insets.bottom + 16}
        onPress={() => list.current?.scrollToOffset({ offset: 0, animated: !reduceMotion })}
      />
      <ModuleFilterSheet
        module={current}
        visible={filtersOpen}
        filters={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFiltersOpen(false);
          run(text.trim(), next);
        }}
      />
    </View>
  );
}
