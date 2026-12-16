import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LICENSE_LABELS } from '@/components/account/account-card';
import { ActiveFilters } from '@/components/search/active-filters';
import { ModuleList } from '@/components/search/module-list';
import { RecentSearches } from '@/components/search/recent-searches';
import { ResultCard, ResultCardPlaceholder } from '@/components/search/result-card';
import { SearchBar } from '@/components/search/search-bar';
import { FilterButton } from '@/components/search/filter-button';
import { IocHeader, resolveIocTab } from '@/components/search/ioc-results';
import { AllResults, LoadMoreFooter, SectionHeading } from '@/components/search/search-results';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchFilterSheet } from '@/components/search/search-filter-sheet';
import { SectionChips } from '@/components/search/section-chips';
import { SuggestionList } from '@/components/search/suggestion-list';
import { ThreatScansPanel } from '@/components/search/threat-scans-panel';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Tabs } from '@/components/ui/tabs';
import { ICONS } from '@/constants/icons';
import { NO_FILTERS, type SearchFilters, type StealerFilter } from '@/constants/search-filters';
import { useConsolidatedSearch } from '@/hooks/use-consolidated-search';
import { useResultWindow } from '@/hooks/use-result-window';
import { useSearchSuggestions } from '@/hooks/use-search-suggestions';
import { useSession } from '@/hooks/use-session';
import { useThreatScans } from '@/hooks/use-threat-scans';
import { getErrorMessage, isApiError } from '@/services/api';
import { addRecentSearch, clearRecentSearches, loadRecentSearches } from '@/services/recent-searches';
import { canFilterStealers, type SearchMode } from '@/services/search';
import { searchKey } from '@/services/search-cache';
import { toast } from '@/services/toast';
import type { SearchSectionKey } from '@/types/search';
import { filterCount } from '@/utils/search-filters';
import { searchTerms, type SearchResult } from '@/utils/search-results';
import { isUnlocked, licenseThatUnlocks, type ModuleRequirement } from '@/utils/licenses';

const keyOf = (result: SearchResult) => result.id;
// Defined once, so a change elsewhere on Home doesn't redraw every card on screen.

const MODES: readonly { value: SearchMode; label: string }[] = [
  { value: 'ioc', label: 'IOC' },
  { value: 'deep', label: 'Deep Search' },
];

const PLACEHOLDERS: Record<SearchMode, string> = {
  ioc: 'Email, domain, IP or hash',
  deep: 'Company, domain, person, CVE…',
};

/** Off for now: Deep Search only calls the search endpoint. */
const THREAT_SCANS_ENABLED = false;

/** Deep Search's threat scans (the web's "Threats Scans Report") come with the scanning right. */
const SCANS_REQUIRE: ModuleRequirement = { flag: 'scanning' };

/** IOC search looks in stealer logs, which only some licences include (spec §5.2). */
const IOC_REQUIRES: ModuleRequirement = { module: 'stealer_logs' };

function errorText(error: unknown): { title: string; message: string } {
  if (isApiError(error) && (error.kind === 'network' || error.kind === 'timeout')) {
    return { title: 'You’re offline', message: 'Check your connection and try again.' };
  }
  return { title: 'Search didn’t work', message: getErrorMessage(error) };
}

/** Shown on the IOC tab when the user's licences don't include stealer logs. */
function IocLocked() {
  return (
    <View className="flex-row gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="pt-0.5">
        <Icon icon={ICONS.locked} size={16} tone="muted" />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-[15px] font-medium text-content">IOC search isn’t in your licence</Text>
        <Text className="text-sm leading-5 text-content-muted">
          It looks up indicators in stealer logs, which come with {LICENSE_LABELS[licenseThatUnlocks(IOC_REQUIRES)]}{' '}
          or Enterprise.
        </Text>
      </View>
    </View>
  );
}

/**
 * Home: search, in two modes under the search bar. IOC looks an indicator up in stealer logs; Deep
 * Search searches every module the user's licences include (spec §4). Before a search it shows recent
 * searches (and, for Deep Search, the modules); after, the results grouped by section.
 */
export default function HomeTab() {
  const session = useSession();
  const { state, loadingMore, refining, search, loadMore, refineStealers, reset } = useConsolidatedSearch();
  const { scans, startScans, clearScans } = useThreatScans();
  const [mode, setMode] = useState<SearchMode>('deep');
  const [text, setText] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [selected, setSelected] = useState<SearchSectionKey | null>(null);
  const [typing, setTyping] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const licenses = session.status === 'signed_in' ? session.session.licenses : [];
  const iocLocked = mode === 'ioc' && !isUnlocked(licenses, IOC_REQUIRES);

  // Suggestions are for Deep Search, while the field has focus and its text isn't what was last searched.
  const searched = state.status === 'idle' ? '' : state.query;
  const suggestions = useSearchSuggestions(text, mode === 'deep' && typing && text.trim() !== searched);

  useEffect(() => {
    void loadRecentSearches().then(setRecent);
  }, []);

  /** Whether a search in this mode has something to look for: text, and for IOC the licence. */
  const canSearch = (query: string, inMode: SearchMode) =>
    query !== '' && (inMode !== 'ioc' || isUnlocked(licenses, IOC_REQUIRES));

  const run = (query: string, inMode: SearchMode = mode, withFilters: SearchFilters = filters) => {
    Keyboard.dismiss();
    setText(query);
    setSelected(null);
    if (!canSearch(query, inMode)) {
      reset();
      clearScans();
      return;
    }
    if (query) setRecent((current) => addRecentSearch(current, query));
    void search(query, inMode, withFilters);
    scanFor(query, inMode);
  };

  /** When scans are on, each Deep Search also starts its threat scans, as on the web; IOC has none. */
  const scanFor = (query: string, inMode: SearchMode) => {
    if (THREAT_SCANS_ENABLED && inMode === 'deep' && isUnlocked(licenses, SCANS_REQUIRE)) startScans(query);
    else clearScans();
  };

  /** Switching tabs runs the current search again in the other mode, so the results match the tab. */
  const changeMode = (next: SearchMode) => {
    if (next === mode) return;
    setMode(next);
    setSelected(null);
    const query = state.status === 'idle' ? '' : state.query;
    if (state.status !== 'idle' && canSearch(query, next)) {
      void search(query, next, filters);
      scanFor(query, next);
    } else {
      reset();
      clearScans();
    }
  };

  /** New filters apply at once to the text in the field, or wait for the next search when it is empty. */
  /** `query`: the IOC builder's field query to search ("" clears the search), or undefined to keep the text. */
  const applyFilters = (next: SearchFilters, query?: string) => {
    setFilters(next);
    setFiltersOpen(false);
    const search = query ?? text.trim();
    if (search) run(search, mode, next);
    else if (query === '') clear();
  };

  const clear = () => {
    setText('');
    setSelected(null);
    reset();
    clearScans();
  };

  // The list asks for more several times as it nears its end; one request at a time.
  const fetchingMore = useRef(false);
  /** The next page failed: the footer offers "Try again" instead of fetching on its own again. */
  const [moreFailed, setMoreFailed] = useState(false);
  const showMore = async (key: SearchSectionKey) => {
    if (fetchingMore.current) return;
    fetchingMore.current = true;
    setMoreFailed(false);
    try {
      await loadMore(key);
    } catch {
      setMoreFailed(true);
    } finally {
      fetchingMore.current = false;
    }
  };

  /**
   * The Stealers row: only the Stealers tab is fetched again. Choosing it counts as picking Stealers,
   * so an empty result says so there instead of the open-tab rule switching to Threats.
   */
  const changeStealerFilter = (stealer: StealerFilter) => {
    if (state.status !== 'done') return;
    setSelected('stealer_model');
    setFilters((current) => ({ ...current, ioc: { ...current.ioc, stealer } }));
    refineStealers({ ...state.filters, ioc: { ...state.filters.ioc, stealer } }).catch((error: unknown) =>
      toast.failure(errorText(error).message),
    );
  };

  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const insets = useSafeAreaInsets();
  const sections = state.status === 'done' ? state.sections : [];
  // What was searched, so Threats cards can mark the values that matched it.
  const terms = state.status === 'done' ? searchTerms(state.query) : [];
  // IOC keeps its Stealers tab (and row) even when the row's choice leaves it empty.
  const iocResults = state.status === 'done' && state.mode === 'ioc' && (sections.length > 0 || state.filters.ioc.stealer !== 'all');
  const iocTab = iocResults ? resolveIocTab(sections, selected === 'stealer_model' || selected === 'threat_model' ? selected : null) : null;
  // One Deep Search section needs no chips: it is shown whole.
  const openSection = sections.length === 1 ? sections[0] : sections.find((section) => section.key === selected);
  /**
   * The section whose cards are the list's rows: IOC's open tab, or the Deep Search section opened
   * with Explore. Rows are drawn only near the screen, so thousands of stealer records stay light.
   * Deep Search's grouped view (at most a few panels of cards) stays in the header.
   */
  const listed = iocTab ? (refining && iocTab === 'stealer_model' ? undefined : sections.find((section) => section.key === iocTab)) : openSection;
  const stored: SearchResult[] = listed?.results ?? [];

  // The stored cards are drawn a few dozen at a time; a new search, tab or row starts again at the top.
  const listKey = state.status === 'done' && listed ? `${searchKey(state.mode, state.query, state.filters)}|${listed.key}` : '';
  const { list, rows, shown, moreStored, scrolledDown, loadNext, scrollToTop, listProps } = useResultWindow({
    listKey,
    stored,
    hasMore: listed?.hasMore ?? false,
    busy: loadingMore !== null || refining,
    failed: moreFailed,
    onFetch: () => {
      if (listed) void showMore(listed.key);
    },
  });

  const header = (
    <View className="gap-5 pb-3">
      <View className="gap-3">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <SearchBar
              value={text}
              onChangeText={setText}
              onSubmit={(query) => run(query)}
              onClear={clear}
              placeholder={PLACEHOLDERS[mode]}
              onFocusChange={setTyping}
            />
          </View>
          {iocLocked ? null : <FilterButton count={filterCount(filters, mode)} onPress={() => setFiltersOpen(true)} />}
        </View>
        <Tabs options={MODES} value={mode} onChange={changeMode} />
        {iocLocked ? null : <ActiveFilters filters={filters} mode={mode} onChange={applyFilters} />}
      </View>
      <SuggestionList suggestions={suggestions} typed={text} onSelect={(query) => run(query)} />

      {iocLocked ? <IocLocked /> : null}

      {state.status === 'idle' && !iocLocked ? (
        <>
          <RecentSearches searches={recent} onSelect={(query) => run(query)} onClear={() => setRecent(clearRecentSearches())} />
          {mode === 'deep' ? <ModuleList licenses={licenses} /> : null}
        </>
      ) : null}

      {state.status === 'loading' ? (
        <View accessibilityLabel="Searching" className="gap-3">
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
        </View>
      ) : null}

      {state.status === 'error' ? (
        <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
          <View className="gap-1">
            <Text className="text-base font-semibold text-content">{errorText(state.error).title}</Text>
            <Text className="text-sm leading-5 text-content-muted">{errorText(state.error).message}</Text>
          </View>
          <Button label="Try again" variant="secondary" onPress={() => void search(state.query, state.mode, state.filters)} />
        </View>
      ) : null}

      {/* As on the web, the report shows once the results have loaded. */}
      {state.status === 'done' && state.mode === 'deep' && scans.status !== 'idle' ? <ThreatScansPanel report={scans} /> : null}

      {state.status === 'done' && sections.length === 0 && !iocResults ? (
        <View className="gap-1 px-1 pt-4">
          <Text className="text-base font-semibold text-content">
            {state.mode === 'ioc' ? 'No stealer or threat records' : 'No results'}
            {state.query ? ` for “${state.query}”` : ''}
            {filterCount(state.filters, state.mode) ? ' with these filters' : ''}
          </Text>
          <Text className="text-sm leading-5 text-content-muted">
            {filterCount(state.filters, state.mode)
              ? state.mode === 'ioc'
                ? 'Remove a filter or widen the dates, or try Deep Search.'
                : 'Remove a filter or widen the dates.'
              : state.mode === 'ioc'
                ? 'Check the indicator, or try Deep Search for a wider search.'
                : 'Try a different spelling or fewer words.'}
          </Text>
        </View>
      ) : null}

      {iocTab && state.status === 'done' ? (
        <IocHeader
          sections={sections}
          active={iocTab}
          onSelect={setSelected}
          stealerFilter={state.filters.ioc.stealer}
          showStealerFilter={canFilterStealers(state.query)}
          onStealerFilter={changeStealerFilter}
          refining={refining}
        />
      ) : sections.length > 0 ? (
        <>
          {sections.length > 1 ? (
            <SectionChips sections={sections} selected={openSection ? openSection.key : null} onSelect={setSelected} />
          ) : null}
          {openSection ? <SectionHeading section={openSection} /> : <AllResults sections={sections} onOpenSection={setSelected} />}
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <FlatList
        ref={list}
        data={rows}
        {...listProps}
        keyExtractor={keyOf}
        renderItem={({ item }) => <ResultCard result={item} terms={terms} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
        ListFooterComponent={
          listed && rows.length > 0 ? (
            <View className="pt-3">
              <LoadMoreFooter
                section={listed}
                shown={shown}
                hasMore={moreStored || listed.hasMore}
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
                void search(state.query, state.mode, state.filters, { fresh: true });
                scanFor(state.query, state.mode);
              }
            : undefined
        }
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: tabBarHeight + 24 }}
      />

      <ScrollTopButton
        visible={scrolledDown}
        bottom={tabBarHeight + 16}
        onPress={scrollToTop}
      />

      <SearchFilterSheet
        visible={filtersOpen}
        mode={mode}
        filters={filters}
        query={text}
        onClose={() => setFiltersOpen(false)}
        onApply={applyFilters}
      />
    </View>
  );
}

function RowGap() {
  return <View className="h-3" />;
}
