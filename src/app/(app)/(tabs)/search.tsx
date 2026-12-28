import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { router, useLocalSearchParams } from 'expo-router';
import { useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Keyboard, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { AccessNotice } from '@/components/access/access-notice';
import { HomeDrawer } from '@/components/navigation/home-drawer';
import { ActiveFilters } from '@/components/search/active-filters';
import { ResultRow } from '@/components/search/result-card';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchFilterSheet } from '@/components/search/search-filter-sheet';
import { SearchHeader } from '@/components/search/search-header';
import { LoadMoreFooter, SectionHeading } from '@/components/search/search-results';
import { SearchError, SearchLoading, SearchMessage } from '@/components/search/search-status';
import { SuggestionList } from '@/components/search/suggestion-list';
import { ThreatScansPanel } from '@/components/search/threat-scans-panel';
import { Appear } from '@/components/ui/appear';
import { Tabs } from '@/components/ui/tabs';
import { DEEP_SEARCH_PLACEHOLDER, DEEP_SEARCH_TABS } from '@/constants/modules';
import { NO_FILTERS, type SearchFilters } from '@/constants/search-filters';
import { useAccessUser } from '@/hooks/use-access';
import { useConsolidatedSearch } from '@/hooks/use-consolidated-search';
import { useFullScreenSearch } from '@/hooks/use-full-screen-search';
import { useLoadMore } from '@/hooks/use-load-more';
import { useResultWindow } from '@/hooks/use-result-window';
import { useSearchSuggestions } from '@/hooks/use-search-suggestions';
import { useThreatScans } from '@/hooks/use-threat-scans';
import { searchKey } from '@/services/search-cache';
import type { SearchSectionKey } from '@/types/search';
import { moduleAccess, searchAccess } from '@/utils/access';
import type { ModuleRequirement } from '@/utils/licenses';
import { filterCount } from '@/utils/search-filters';
import type { SearchResult } from '@/utils/search-results';

const keyOf = (result: SearchResult) => result.id;

/** The tabs' cross-fade, before the keyboard opens. */
const FOCUS_DELAY_MS = 200;

/** Off for now: Deep Search only calls the search endpoint. */
const THREAT_SCANS_ENABLED = false;

/** Deep Search's threat scans (the web's "Threats Scans Report") come with the scanning right. */
const SCANS_REQUIRE: ModuleRequirement = { flag: 'scanning' };

const labelOf = (key: SearchSectionKey) => DEEP_SEARCH_TABS.find(({ value }) => value === key)?.label ?? '';

/**
 * Deep Search, from the Figma design: one search across every module the user's licences include
 * (spec §4), its results split over the header's tabs. A search opens on the tab last picked, or, when
 * none was, on the first with results.
 */
export default function SearchTab() {
  const user = useAccessUser();
  const surface = String(useCSSVariable('--color-surface'));
  const access = searchAccess(user, 'deep');
  const locked = access.allowed ? null : access;
  const { state, loadingMore, search, loadMore, reset } = useConsolidatedSearch();
  const { moreFailed, showMore } = useLoadMore(loadMore);
  const { scans, startScans, clearScans } = useThreatScans();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<SearchSectionKey | null>(null);
  const [typing, setTyping] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Home's search field opens this tab ready to type. The request is cleared, so the next visit doesn't repeat it.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!focus) return;
    // Once the tab is in place: Android ignores a focus asked for while the screen is still being shown.
    const timer = setTimeout(() => {
      input.current?.focus();
      router.setParams({ focus: undefined });
    }, FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [focus]);

  // Suggestions show while the field has focus and its text isn't what was last searched.
  const searched = state.status === 'idle' ? '' : state.query;
  const suggestions = useSearchSuggestions(text, !locked && typing && text.trim() !== searched);

  /** When scans are on, each search also starts its threat scans, as on the web. */
  const scanFor = (query: string) => {
    if (THREAT_SCANS_ENABLED && moduleAccess(user, SCANS_REQUIRE).allowed) startScans(query);
    else clearScans();
  };

  const clear = () => {
    setText('');
    reset();
    clearScans();
  };

  const run = (query: string, withFilters: SearchFilters = filters) => {
    Keyboard.dismiss();
    setText(query);
    if (!query || locked) {
      reset();
      clearScans();
      return;
    }
    void search(query, 'deep', withFilters);
    scanFor(query);
  };

  /** New filters apply at once to the text in the field, or wait for the next search when it is empty. */
  const applyFilters = (next: SearchFilters) => {
    setFilters(next);
    setFiltersOpen(false);
    if (text.trim()) run(text.trim(), next);
  };

  // The tenant data can arrive after a search ran: a lock that appears then clears its results.
  const clearLocked = locked !== null && state.status !== 'idle';
  useEffect(() => {
    if (clearLocked) {
      reset();
      clearScans();
    }
  }, [clearLocked, reset, clearScans]);

  const searching = state.status !== 'idle';
  useFullScreenSearch(searching, clear);

  const insets = useSafeAreaInsets();
  const dockHeight = useContext(BottomTabBarHeightContext) ?? 0;
  /** What the bottom of the screen loses to the dock, or without it to the phone's own buttons. */
  const bottomSpace = searching ? insets.bottom : dockHeight;

  const sections = state.status === 'done' ? state.sections : [];
  /** The tabs that have results, in their order. */
  const found = DEEP_SEARCH_TABS.filter(({ value }) => sections.some((section) => section.key === value));
  const tab = picked ?? found[0]?.value ?? DEEP_SEARCH_TABS[0].value;
  const section = sections.find((item) => item.key === tab);

  // The stored cards are drawn a few dozen at a time; a new search or tab starts again at the top.
  const { list, rows, shown, moreStored, scrolledDown, loadNext, scrollToTop, listProps } = useResultWindow({
    listKey: state.status === 'done' && section ? `${searchKey('deep', state.query, state.filters)}|${tab}` : '',
    stored: section?.results ?? [],
    hasMore: section?.hasMore ?? false,
    busy: loadingMore !== null,
    failed: moreFailed,
    onFetch: () => {
      if (section) void showMore(section.key);
    },
  });

  /** Why the open tab is empty: the search found nothing at all, or only in other tabs. */
  const emptyMessage = () => {
    if (found.length > 0) return `This search has results in ${found.map(({ label }) => label).join(', ')}.`;
    return filterCount(filters, 'deep') ? 'Remove a filter or widen the dates.' : 'Try a different spelling or fewer words.';
  };

  const status = (
    <View className="gap-5 pb-3">
      {locked ? <AccessNotice name="Deep Search" denial={locked} /> : null}
      <SuggestionList suggestions={suggestions} typed={text} onSelect={(query) => run(query)} />
      {state.status === 'idle' && !locked && suggestions.length === 0 ? (
        <SearchMessage title="Search every module at once" message="Results are sorted into the tabs above." />
      ) : null}
      {state.status === 'loading' ? <SearchLoading /> : null}
      {state.status === 'error' ? <SearchError error={state.error} onRetry={() => run(state.query, state.filters)} /> : null}
      {/* As on the web, the report shows once the results have loaded. */}
      {state.status === 'done' && scans.status !== 'idle' ? <ThreatScansPanel report={scans} /> : null}
      {state.status === 'done' && !section ? (
        <SearchMessage
          key={tab}
          title={`No ${found.length > 0 ? `${labelOf(tab)} ` : ''}results for “${state.query}”`}
          message={emptyMessage()}
        />
      ) : null}
      {section ? (
        <Appear key={section.key}>
          <SectionHeading section={section} />
        </Appear>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-page">
      <SearchHeader
        locked={locked !== null}
        onMenu={() => setMenuOpen(true)}
        filterCount={filterCount(filters, 'deep')}
        onFilters={() => setFiltersOpen(true)}
        value={text}
        onChangeText={setText}
        onSubmit={(query) => run(query)}
        onClear={clear}
        alwaysClearable={searching}
        placeholder={DEEP_SEARCH_PLACEHOLDER}
        inputRef={input}
        onFocusChange={setTyping}>
        {locked ? null : (
          <View className="px-5">
            <Tabs prominent scroll options={DEEP_SEARCH_TABS} value={tab} onChange={setPicked} />
            {/* The tabs fade out at the right edge: there are more to scroll to. */}
            <View
              pointerEvents="none"
              className="absolute bottom-px right-0 top-0 w-12"
              style={{ experimental_backgroundImage: `linear-gradient(to right, ${surface}00, ${surface})` }}
            />
          </View>
        )}
      </SearchHeader>

      {filterCount(filters, 'deep') ? (
        <View className="px-5 pt-3">
          <ActiveFilters filters={filters} mode="deep" onChange={applyFilters} />
        </View>
      ) : null}

      <FlatList
        ref={list}
        data={rows}
        {...listProps}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <ResultRow index={index} result={item} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={status}
        ListFooterComponent={
          section && rows.length > 0 ? (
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
        // Pull down to search again past the saved answer.
        refreshing={false}
        onRefresh={
          state.status === 'done'
            ? () => {
                void search(state.query, 'deep', state.filters, { fresh: true });
                scanFor(state.query);
              }
            : undefined
        }
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomSpace + 24 }}
      />

      <ScrollTopButton visible={scrolledDown} bottom={bottomSpace + 16} onPress={scrollToTop} />
      <HomeDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
      <SearchFilterSheet
        visible={filtersOpen}
        mode="deep"
        filters={filters}
        query={text}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => applyFilters(next)}
      />
    </View>
  );
}

function RowGap() {
  return <View className="h-3" />;
}
