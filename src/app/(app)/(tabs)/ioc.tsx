import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useEffect, useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccessNotice } from '@/components/access/access-notice';
import { HomeDrawer } from '@/components/navigation/home-drawer';
import { ActiveFilters } from '@/components/search/active-filters';
import { ResultRow } from '@/components/search/result-card';
import { SearchHeader } from '@/components/search/search-header';
import { LoadMoreFooter, SectionHeading } from '@/components/search/search-results';
import { SearchError, SearchLoading, SearchMessage } from '@/components/search/search-status';
import { ScrollTopButton } from '@/components/search/scroll-top-button';
import { SearchFilterSheet } from '@/components/search/search-filter-sheet';
import { Tabs } from '@/components/ui/tabs';
import { NO_FILTERS, type SearchFilters } from '@/constants/search-filters';
import { useAccessUser } from '@/hooks/use-access';
import { useConsolidatedSearch } from '@/hooks/use-consolidated-search';
import { useFullScreenSearch } from '@/hooks/use-full-screen-search';
import { useIocKind } from '@/hooks/use-ioc-kind';
import { useLoadMore } from '@/hooks/use-load-more';
import { useResultWindow } from '@/hooks/use-result-window';
import { searchKey } from '@/services/search-cache';
import { searchAccess } from '@/utils/access';
import { asIocKind, IOC_KINDS, queryLabel, toIocQuery, type IocKind } from '@/utils/ioc-builder';
import { filterCount } from '@/utils/search-filters';
import { searchTerms, type SearchResult } from '@/utils/search-results';

// Defined once, so a change elsewhere on the screen doesn't redraw every card.
const keyOf = (result: SearchResult) => result.id;

/**
 * IOC search: looks an indicator up in stealer logs (leaked logins). The search across every module is
 * the Search tab.
 */
export default function IocScreen() {
  const user = useAccessUser();
  const { state, loadingMore, search, loadMore, reset } = useConsolidatedSearch();
  const { moreFailed, showMore } = useLoadMore(loadMore);
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const types = useIocKind(text);

  const access = searchAccess(user, 'ioc');
  const locked = access.allowed ? null : access;

  /** `wanted`: the query to send, when it isn't `query` in the open type tab. */
  const run = (query: string, withFilters: SearchFilters = filters, wanted = types.queryFor(query)) => {
    Keyboard.dismiss();
    setText(query);
    if (wanted && !locked) void search(wanted, 'ioc', withFilters);
    else reset();
  };

  /** Another type for the same text: searched again in that field. */
  const chooseType = (kind: IocKind) => {
    types.pick(kind);
    const query = text.trim();
    if (query) run(query, filters, asIocKind(query, kind));
  };

  const clear = () => {
    setText('');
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

  const insets = useSafeAreaInsets();
  const dockHeight = useContext(BottomTabBarHeightContext) ?? 0;
  /** What the bottom of the screen loses to the dock, or without it to the phone's own buttons. */
  const bottomSpace = searching ? insets.bottom : dockHeight;
  const section = state.status === 'done' ? state.sections[0] : undefined;
  // What was searched, so cards can mark the values that matched it.
  const terms = state.status === 'done' ? searchTerms(toIocQuery(state.query)) : [];
  // Its cards are the list's rows: drawn only near the screen, so thousands of records stay light.
  const stored: SearchResult[] = section?.results ?? [];

  // The stored cards are drawn a few dozen at a time; a new search starts again at the top.
  const listKey = state.status === 'done' && section ? `${searchKey(state.mode, state.query, state.filters)}|${section.key}` : '';
  const { list, rows, shown, moreStored, scrolledDown, loadNext, scrollToTop, listProps } = useResultWindow({
    listKey,
    stored,
    hasMore: section?.hasMore ?? false,
    busy: loadingMore !== null,
    failed: moreFailed,
    onFetch: () => {
      if (section) void showMore(section.key);
    },
  });

  const header = (
    <View className="gap-5 pb-3">
      {locked ? <AccessNotice name="IOC search" denial={locked} /> : null}
      {state.status === 'idle' && !locked ? (
        <SearchMessage title="Look up an indicator" message="Checks leaked logins from stealer logs." />
      ) : null}
      {state.status === 'loading' ? <SearchLoading /> : null}
      {state.status === 'error' ? <SearchError error={state.error} onRetry={() => void search(state.query, 'ioc', state.filters)} /> : null}

      {state.status === 'done' && !section ? (
        <SearchMessage
          title={`No stealer records for “${queryLabel(state.query)}”${filterCount(state.filters, 'ioc') ? ' with these filters' : ''}`}
          message={
            filterCount(state.filters, 'ioc')
              ? 'Remove a filter or widen the dates, or try the Search tab.'
              : 'Check that the right type is selected above, or try the Search tab.'
          }
        />
      ) : null}

      {section ? <SectionHeading section={section} /> : null}
    </View>
  );

  return (
    <View className="flex-1 bg-page">
      <SearchHeader
        locked={locked !== null}
        onMenu={() => setMenuOpen(true)}
        filterCount={filterCount(filters, 'ioc')}
        onFilters={() => setFiltersOpen(true)}
        value={text}
        onChangeText={setText}
        onSubmit={(query) => run(query)}
        onClear={clear}
        alwaysClearable={searching}
        placeholder="Domain, email, IP or card">
        {locked || !types.kind ? null : (
          <View className="px-5">
            <Tabs prominent scroll options={IOC_KINDS} value={types.kind} onChange={chooseType} />
          </View>
        )}
      </SearchHeader>

      {filterCount(filters, 'ioc') ? (
        <View className="px-5 pt-3">
          <ActiveFilters filters={filters} mode="ioc" onChange={applyFilters} />
        </View>
      ) : null}

      <FlatList
        ref={list}
        data={rows}
        {...listProps}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => <ResultRow index={index} result={item} terms={terms} />}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={header}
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
          state.status === 'done' ? () => void search(state.query, 'ioc', state.filters, { fresh: true }) : undefined
        }
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomSpace + 24 }}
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
