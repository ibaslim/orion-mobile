import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, PanResponder, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccessNotice } from '@/components/access/access-notice';
import { HomeDrawer } from '@/components/navigation/home-drawer';
import { MenuHeader } from '@/components/navigation/menu-header';
import { ActiveFilters } from '@/components/search/active-filters';
import { InsightsPanel } from '@/components/search/insights-panel';
import { ResultRow } from '@/components/search/result-card';
import { SearchBar } from '@/components/search/search-bar';
import { FilterButton } from '@/components/search/filter-button';
import { IocHeader, resolveIocTab } from '@/components/search/ioc-results';
import { LoadMoreFooter } from '@/components/search/search-results';
import { SearchError, searchErrorText, SearchLoading, SearchMessage } from '@/components/search/search-status';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchFilterSheet } from '@/components/search/search-filter-sheet';
import { NO_FILTERS, type SearchFilters, type StealerFilter } from '@/constants/search-filters';
import { useAccessUser } from '@/hooks/use-access';
import { useConsolidatedSearch } from '@/hooks/use-consolidated-search';
import { useFullScreenSearch } from '@/hooks/use-full-screen-search';
import { useInsights } from '@/hooks/use-insights';
import { useLoadMore } from '@/hooks/use-load-more';
import { useResultWindow } from '@/hooks/use-result-window';
import { canFilterStealers, type IocTab } from '@/services/search';
import { searchKey } from '@/services/search-cache';
import { toast } from '@/services/toast';
import { isSearchOffered, searchAccess } from '@/utils/access';
import { filterCount } from '@/utils/search-filters';
import { searchTerms, type SearchResult } from '@/utils/search-results';

// Defined once, so a change elsewhere on Home doesn't redraw every card on screen.
const keyOf = (result: SearchResult) => result.id;

/** A drag to the right that starts this close to the left edge (dp) opens the menu. */
const EDGE_WIDTH = 40;
const EDGE_DRAG = 12;

/**
 * Home: insights on what the indexes hold, and IOC search, which looks an indicator up in stealer logs
 * and other threat records. Its results take the insights' place. Deep Search is the Search tab.
 */
export default function HomeTab() {
  const user = useAccessUser();
  const { state, loadingMore, refining, search, loadMore, refineStealers, reset } = useConsolidatedSearch();
  const { moreFailed, showMore } = useLoadMore(loadMore);
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<IocTab | null>(null);
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { state: insights, refreshing, retry: retryInsights, refresh: refreshInsights } = useInsights();

  // Without the licence for it there is no search, only the insights. An offered search can still be
  // locked by the subscription: it then says why. The insights stay open.
  const hasSearch = isSearchOffered(user, 'ioc');
  const access = searchAccess(user, 'ioc');
  const locked = access.allowed ? null : access;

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

  const run = (query: string, withFilters: SearchFilters = filters) => {
    Keyboard.dismiss();
    setText(query);
    setSelected(null);
    if (query && !locked) void search(query, 'ioc', withFilters);
    else reset();
  };

  const clear = () => {
    setText('');
    setSelected(null);
    reset();
  };

  /**
   * New filters apply at once to the text in the field, or wait for the next search when it is empty.
   * `query`: the IOC builder's field query to search ("" clears the search), or undefined to keep the text.
   */
  const applyFilters = (next: SearchFilters, query?: string) => {
    setFilters(next);
    setFiltersOpen(false);
    const wanted = query ?? text.trim();
    if (wanted) run(wanted, next);
    else if (query === '') clear();
  };

  // The tenant data can arrive after a search ran: a lock that appears then clears its results.
  const clearLocked = locked !== null && state.status !== 'idle';
  useEffect(() => {
    if (clearLocked) reset();
  }, [clearLocked, reset]);

  const searching = state.status !== 'idle';
  useFullScreenSearch(searching, clear);

  /**
   * The Stealers row: only the Stealers tab is fetched again. Choosing it counts as picking Stealers,
   * so an empty result says so there instead of the open-tab rule switching to Threats.
   */
  const changeStealerFilter = (stealer: StealerFilter) => {
    if (state.status !== 'done') return;
    setSelected('stealer_model');
    setFilters((current) => ({ ...current, ioc: { ...current.ioc, stealer } }));
    refineStealers({ ...state.filters, ioc: { ...state.filters.ioc, stealer } }).catch((error: unknown) =>
      toast.failure(searchErrorText(error).message),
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
  const iocResults = state.status === 'done' && (sections.length > 0 || state.filters.ioc.stealer !== 'all');
  const iocTab = iocResults ? resolveIocTab(sections, selected) : null;
  /** The open tab, whose cards are the list's rows: drawn only near the screen, so thousands of records stay light. */
  const listed = refining && iocTab === 'stealer_model' ? undefined : sections.find((section) => section.key === iocTab);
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
        <AccessNotice name="IOC search" denial={locked} />
      ) : (
        <View className="gap-3">
          <View className="flex-row gap-2">
            <View className="flex-1">
              <SearchBar
                value={text}
                onChangeText={setText}
                onSubmit={(query) => run(query)}
                onClear={clear}
                alwaysClearable={searching}
                placeholder="Email, domain, IP or hash"
              />
            </View>
            <FilterButton count={filterCount(filters, 'ioc')} onPress={() => setFiltersOpen(true)} />
          </View>
          <ActiveFilters filters={filters} mode="ioc" onChange={applyFilters} />
        </View>
      )}

      {state.status === 'idle' ? <InsightsPanel state={insights} onRetry={retryInsights} /> : null}

      {state.status === 'loading' ? <SearchLoading /> : null}
      {state.status === 'error' ? <SearchError error={state.error} onRetry={() => run(state.query, state.filters)} /> : null}

      {state.status === 'done' && !iocResults ? (
        <SearchMessage
          title={`No stealer or threat records for “${state.query}”${filterCount(state.filters, 'ioc') ? ' with these filters' : ''}`}
          message={
            filterCount(state.filters, 'ioc')
              ? 'Remove a filter or widen the dates, or try the Search tab.'
              : 'Check the indicator, or try the Search tab for a wider search.'
          }
        />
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
      ) : null}
    </View>
  );

  return (
    <View {...edgePan.panHandlers} collapsable={false} style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <MenuHeader
        title="Home"
        onMenu={() => setMenuOpen(true)}
      />
      <FlatList
        ref={list}
        data={rows}
        {...listProps}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <ResultRow index={index} result={item} terms={terms} />}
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
            ? () => void search(state.query, state.mode, state.filters, { fresh: true })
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

      <HomeDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />

      <SearchFilterSheet
        visible={filtersOpen}
        mode="ioc"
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
