import { useFocusEffect, useNavigation } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Keyboard, PanResponder, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccessNotice } from '@/components/access/access-notice';
import { HomeDrawer } from '@/components/navigation/home-drawer';
import { MenuHeader } from '@/components/navigation/menu-header';
import { ActiveFilters } from '@/components/search/active-filters';
import { InsightsPanel } from '@/components/search/insights-panel';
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
import { Text } from '@/components/ui/text';
import { SEARCH_MODES } from '@/constants/modules';
import { NO_FILTERS, type SearchFilters, type StealerFilter } from '@/constants/search-filters';
import { useAccessUser } from '@/hooks/use-access';
import { useConsolidatedSearch } from '@/hooks/use-consolidated-search';
import { useInsights } from '@/hooks/use-insights';
import { useResultWindow } from '@/hooks/use-result-window';
import { useSearchSuggestions } from '@/hooks/use-search-suggestions';
import { useThreatScans } from '@/hooks/use-threat-scans';
import { takePendingSearchMode } from '@/lib/pending-search-mode';
import { getErrorMessage, isApiError } from '@/services/api';
import { canFilterStealers, type SearchMode } from '@/services/search';
import { searchKey } from '@/services/search-cache';
import { toast } from '@/services/toast';
import type { SearchSectionKey } from '@/types/search';
import { isSearchOffered, moduleAccess, searchAccess, type AccessDecision } from '@/utils/access';
import { filterCount } from '@/utils/search-filters';
import { searchTerms, type SearchResult } from '@/utils/search-results';
import type { ModuleRequirement } from '@/utils/licenses';

const keyOf = (result: SearchResult) => result.id;
// Defined once, so a change elsewhere on Home doesn't redraw every card on screen.

/** A drag to the right that starts this close to the left edge (dp) opens the menu. */
const EDGE_WIDTH = 40;
const EDGE_DRAG = 12;

const PLACEHOLDERS: Record<SearchMode, string> = {
  ioc: 'Email, domain, IP or hash',
  deep: 'Company, domain, person, CVE…',
};

/** Off for now: Deep Search only calls the search endpoint. */
const THREAT_SCANS_ENABLED = false;

/** Deep Search's threat scans (the web's "Threats Scans Report") come with the scanning right. */
const SCANS_REQUIRE: ModuleRequirement = { flag: 'scanning' };

function errorText(error: unknown): { title: string; message: string } {
  if (isApiError(error) && (error.kind === 'network' || error.kind === 'timeout')) {
    return { title: 'You’re offline', message: 'Check your connection and try again.' };
  }
  return { title: 'Search didn’t work', message: getErrorMessage(error) };
}

/**
 * Home: search, in the mode picked from the side menu and named in the header. Deep Search, the one it
 * opens on, searches every module the user's licences include (spec §4); IOC looks an indicator up in
 * stealer logs. Before a search it shows only the insights; after, the results grouped by section.
 */
export default function HomeTab() {
  const user = useAccessUser();
  const { state, loadingMore, refining, search, loadMore, refineStealers, reset } = useConsolidatedSearch();
  const { scans, startScans, clearScans } = useThreatScans();
  const [chosenMode, setMode] = useState<SearchMode>('deep');
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<SearchSectionKey | null>(null);
  const [typing, setTyping] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { state: insights, refreshing, retry: retryInsights, refresh: refreshInsights } = useInsights();

  // Only the searches the user's licences include are offered, Deep Search first. With none, Home
  // shows the insights alone, as the web's homepage does without its search bar.
  const offered = SEARCH_MODES.map(({ value }) => value).filter((value) => isSearchOffered(user, value));
  const hasSearch = offered.length > 0;
  const mode: SearchMode = offered.includes(chosenMode) ? chosenMode : (offered[0] ?? chosenMode);

  // An offered search can still be locked by the subscription: it then says why. The insights stay open.
  const access: Record<SearchMode, AccessDecision> = {
    ioc: searchAccess(user, 'ioc'),
    deep: searchAccess(user, 'deep'),
  };
  const locked = access[mode].allowed ? null : access[mode];

  // Suggestions are for Deep Search, while the field has focus and its text isn't what was last searched.
  const searched = state.status === 'idle' ? '' : state.query;
  const suggestions = useSearchSuggestions(text, mode === 'deep' && !locked && typing && text.trim() !== searched);

  // Where the drag began is `moveX - dx`: `x0` is only set once the drag has been claimed.
  const edgePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.moveX - g.dx < EDGE_WIDTH && g.dx > EDGE_DRAG && g.dx > Math.abs(g.dy) * 2,
        onPanResponderGrant: () => setMenuOpen(true),
      }),
    [],
  );

  /** Whether a search in this mode has something to look for and is allowed to. */
  const canSearch = (query: string, inMode: SearchMode) => query !== '' && access[inMode].allowed;

  const run = (query: string, inMode: SearchMode = mode, withFilters: SearchFilters = filters) => {
    Keyboard.dismiss();
    setText(query);
    setSelected(null);
    if (!canSearch(query, inMode)) {
      reset();
      clearScans();
      return;
    }
    void search(query, inMode, withFilters);
    scanFor(query, inMode);
  };

  /** When scans are on, each Deep Search also starts its threat scans, as on the web; IOC has none. */
  const scanFor = (query: string, inMode: SearchMode) => {
    if (THREAT_SCANS_ENABLED && inMode === 'deep' && moduleAccess(user, SCANS_REQUIRE).allowed) startScans(query);
    else clearScans();
  };

  /** Switching mode runs the current search again in the other one, so the results match the header. */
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

  // Back from a module whose menu picked a search. Run on every render, it finds nothing after the first.
  useFocusEffect(() => {
    const picked = takePendingSearchMode();
    if (picked) changeMode(picked);
  });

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

  // The tenant data can arrive after a search ran: a lock that appears then clears its results.
  const clearLocked = locked !== null && state.status !== 'idle';
  useEffect(() => {
    if (clearLocked) {
      reset();
      clearScans();
    }
  }, [clearLocked, reset, clearScans]);

  // A search takes the whole screen, as in the modules: the tab dock leaves until it is cleared, by
  // the field's clear button or Android's back.
  const searching = state.status !== 'idle';
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: searching ? { display: 'none' } : undefined });
  }, [navigation, searching]);
  useFocusEffect(() => {
    if (!searching) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      clear();
      return true;
    });
    return () => back.remove();
  });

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

  const insets = useSafeAreaInsets();
  const dockHeight = useContext(BottomTabBarHeightContext) ?? 0;
  /** What the bottom of the screen loses to the dock, or without it to the phone's own buttons. */
  const bottomSpace = searching ? insets.bottom : dockHeight;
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
      {/* No search at all: nothing here. A locked one has no bar: the notice says why, in its place. */}
      {!hasSearch ? null : locked ? (
        <AccessNotice name={mode === 'ioc' ? 'IOC search' : 'Deep Search'} denial={locked} />
      ) : (
        <>
          <View className="gap-3">
            <View className="flex-row gap-2">
              <View className="flex-1">
                <SearchBar
                  value={text}
                  onChangeText={setText}
                  onSubmit={(query) => run(query)}
                  onClear={clear}
                  alwaysClearable={searching}
                  placeholder={PLACEHOLDERS[mode]}
                  onFocusChange={setTyping}
                />
              </View>
              <FilterButton count={filterCount(filters, mode)} onPress={() => setFiltersOpen(true)} />
            </View>
            <ActiveFilters filters={filters} mode={mode} onChange={applyFilters} />
          </View>
          <SuggestionList suggestions={suggestions} typed={text} onSelect={(query) => run(query)} />
        </>
      )}

      {state.status === 'idle' ? <InsightsPanel state={insights} onRetry={retryInsights} /> : null}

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
    <View {...edgePan.panHandlers} collapsable={false} style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <MenuHeader
        title={hasSearch ? (SEARCH_MODES.find(({ value }) => value === mode)?.label ?? '') : 'Home'}
        onMenu={() => setMenuOpen(true)}
      />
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
        // Pull down to search again past the saved answer, or for new insights before a search.
        refreshing={state.status === 'idle' && refreshing}
        onRefresh={
          state.status === 'done'
            ? () => {
                void search(state.query, state.mode, state.filters, { fresh: true });
                scanFor(state.query, state.mode);
              }
            : state.status === 'idle'
              ? refreshInsights
              : undefined
        }
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: bottomSpace + 24 }}
      />

      <ScrollTopButton
        visible={scrolledDown}
        bottom={bottomSpace + 16}
        onPress={scrollToTop}
      />

      <HomeDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        mode={mode}
        onSelectMode={changeMode}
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
