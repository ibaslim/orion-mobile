import { useEffect, useRef, useState } from 'react';

import { NO_FILTERS, type SearchFilters } from '@/constants/search-filters';
import { SEARCH_SECTIONS } from '@/constants/modules';
import { isApiError } from '@/services/api';
import { searchAptIntel, searchConsolidated, searchIoc, type IocTab, type SearchMode } from '@/services/search';
import type { ConsolidatedSearchResponse, SearchSectionKey } from '@/types/search';
import { clearSearchCache, readCachedSearch, saveCachedSearch, searchKey } from '@/services/search-cache';
import { toSearchResult, type SearchResult } from '@/utils/search-results';

export type SearchSection = {
  key: SearchSectionKey;
  title: string;
  /** The web app's name for the section's panel, e.g. "Leak Results". */
  heading: string;
  results: SearchResult[];
  /** Pages loaded so far, and how many the server has. */
  page: number;
  pageCount: number;
  /** How many records match in all, when the server says (the IOC searches do). */
  total?: number;
  /**
   * Whether "Load more" can bring more. IOC follows the web app: more is offered until a page adds
   * nothing new, whatever Page_Count says. Deep Search follows Page_Count.
   */
  hasMore: boolean;
};

export type SearchState =
  | { status: 'idle' }
  | ({ status: 'loading' } & SearchInput)
  | ({ status: 'error'; error: unknown } & SearchInput)
  | ({ status: 'done'; sections: SearchSection[] } & SearchInput);

/** What a search was run with. Only the filters of its own tab apply. */
type SearchInput = { query: string; mode: SearchMode; filters: SearchFilters };

/** One page of a search. IOC can fetch one of its two tabs alone (`only`); Deep Search pages every section together. */
function fetchPage({ query, mode, filters }: SearchInput, page: number, signal: AbortSignal, only?: IocTab) {
  return mode === 'ioc'
    ? searchIoc({ q: query, page }, filters.ioc, { signal, only })
    : searchConsolidated({ q: query, page }, filters.deep, { signal });
}

const isIocTab = (key: SearchSectionKey): key is IocTab => key === 'stealer_model' || key === 'threat_model';

/**
 * Deep Search's first page, as the web's consolidated page asks for it: the consolidated search and,
 * beside it, /api/search/apt-intel for Actors & Malware. The web merges apt_model, malware_model and
 * the apt-intel records into one "Actors & Malware Results" panel, each record once, so the app does
 * too: `malware_model` is folded into `apt_model`, and its count is the consolidated count when there
 * is one, else apt-intel's.
 */
async function fetchDeepFirstPage(input: SearchInput, signal: AbortSignal) {
  const [response, aptIntel] = await Promise.all([
    searchConsolidated({ q: input.query, page: 1 }, input.filters.deep, { signal }),
    searchAptIntel(input.query, input.filters.deep, { signal }),
  ]);
  const sections = readPage(response, 1);
  const apt = sections.get('apt_model');
  const malware = sections.get('malware_model');
  sections.delete('malware_model');
  const extra = aptIntel.results.map((result, index) => toSearchResult(result, 'apt_model', 900_000 + index));
  const results = appendUnique(appendUnique(apt?.results ?? [], malware?.results ?? []), extra);
  if (results.length === 0) return sections;
  const pageCount = Math.max(apt?.pageCount ?? 1, malware?.pageCount ?? 1);
  const consolidatedCount = (response.apt_model?.Page_Count ?? 0) + (response.malware_model?.Page_Count ?? 0);
  const merged: SearchSection = {
    key: 'apt_model',
    title: apt?.title ?? SEARCH_SECTIONS.find((item) => item.key === 'apt_model')!.title,
    heading: apt?.heading ?? SEARCH_SECTIONS.find((item) => item.key === 'apt_model')!.heading,
    results,
    page: 1,
    pageCount,
    // The web's "Result count": the consolidated count when there is one, else apt-intel's total.
    total: Math.ceil(consolidatedCount) || aptIntel.total || results.length,
    hasMore: 1 < pageCount,
  };
  // Kept in display order: rebuilt so Actors & Malware sits where SEARCH_SECTIONS puts it.
  const ordered = new Map<SearchSectionKey, SearchSection>();
  for (const { key } of SEARCH_SECTIONS) {
    const section = key === 'apt_model' ? merged : sections.get(key);
    if (section) ordered.set(key, section);
  }
  return ordered;
}

/** Sections of one page of results, in display order. Sections without results are left out. */
function readPage(response: ConsolidatedSearchResponse, page: number): Map<SearchSectionKey, SearchSection> {
  const sections = new Map<SearchSectionKey, SearchSection>();
  for (const { key, title, heading } of SEARCH_SECTIONS) {
    const raw = response[key];
    const results = raw?.Result ?? [];
    if (!raw || results.length === 0) continue;
    sections.set(key, {
      key,
      title,
      heading,
      // A page can repeat a record; each is kept once, so the list's rows have unique keys.
      results: appendUnique(
        [],
        results.map((result, index) => toSearchResult(result, key, (page - 1) * 100_000 + index)),
      ),
      page,
      // Page_Count can be fractional (0.2 means one partly filled page), so round it up.
      pageCount: Math.max(page, Math.ceil(raw.Page_Count) || 1),
      total: typeof raw.Total_Hits === 'number' && raw.Total_Hits > 0 ? raw.Total_Hits : undefined,
      hasMore: isIocTab(key) ? true : page < Math.max(page, Math.ceil(raw.Page_Count) || 1),
    });
  }
  return sections;
}

/** Keeps the first copy of each result, as pages can overlap. */
function appendUnique(current: SearchResult[], more: SearchResult[]): SearchResult[] {
  const seen = new Set(current.map((result) => result.id));
  return [...current, ...more.filter((result) => !seen.has(result.id))];
}

const isAborted = (error: unknown) => isApiError(error) && error.kind === 'aborted';

/**
 * The Home screen's search, in either mode (IOC or Deep Search). A new search cancels the one in flight. The server pages
 * every section together, so loading more for one section fetches the next page and keeps that
 * section's results, plus those of any section that was on the same page.
 */
export function useConsolidatedSearch() {
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const [loadingMore, setLoadingMore] = useState<SearchSectionKey | null>(null);
  /** The Stealers tab is being fetched again for a new Stealers row choice. */
  const [refining, setRefining] = useState(false);
  const request = useRef<AbortController | null>(null);

  // Leaving the signed-in screens (sign-out) cancels the search and forgets every saved one.
  useEffect(
    () => () => {
      request.current?.abort();
      clearSearchCache();
    },
    [],
  );

  // Each finished search is saved with the pages loaded so far, so going back to it is instant.
  useEffect(() => {
    if (state.status === 'done' && !refining && loadingMore === null) {
      saveCachedSearch(searchKey(state.mode, state.query, state.filters), state);
    }
  }, [state, refining, loadingMore]);

  const start = () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    return controller;
  };

  /** `fresh` skips the saved answer and asks the server again (pull to refresh). */
  const search = async (
    query: string,
    mode: SearchMode,
    filters: SearchFilters = NO_FILTERS,
    { fresh = false } = {},
  ) => {
    const input: SearchInput = { query, mode, filters };
    const controller = start();
    setLoadingMore(null);
    setRefining(false);
    const saved = fresh ? undefined : readCachedSearch<SearchState>(searchKey(mode, query, filters));
    if (saved?.status === 'done') {
      // Already answered: shown at once, without asking the server again.
      setState({ ...saved, filters });
      return;
    }
    setState({ status: 'loading', ...input });
    try {
      const sections =
        mode === 'deep'
          ? await fetchDeepFirstPage(input, controller.signal)
          : readPage(await fetchPage(input, 1, controller.signal), 1);
      setState({ status: 'done', ...input, sections: [...sections.values()] });
    } catch (error) {
      if (!isAborted(error)) setState({ status: 'error', ...input, error });
    }
  };

  const loadMore = async (key: SearchSectionKey) => {
    if (state.status !== 'done' || loadingMore) return;
    const section = state.sections.find((item) => item.key === key);
    if (!section?.hasMore) return;

    const { query, mode, filters } = state;
    const page = section.page + 1;
    const controller = start();
    setLoadingMore(key);
    try {
      // IOC's tabs page on their own; Deep Search's sections share pages.
      const only = mode === 'ioc' && isIocTab(key) ? key : undefined;
      const next = readPage(await fetchPage({ query, mode, filters }, page, controller.signal, only), page);
      setState((current) => {
        // A different search finished meanwhile: these results belong to the old one.
        if (
          current.status !== 'done' ||
          current.query !== query ||
          current.mode !== mode ||
          current.filters !== filters
        ) {
          return current;
        }
        const sections = current.sections.map((item) => {
          // Later consolidated pages bring malware_model apart; it belongs to Actors & Malware.
          const more =
            item.key === 'apt_model' && next.has('malware_model')
              ? {
                  ...(next.get('malware_model') as SearchSection),
                  results: [...(next.get('apt_model')?.results ?? []), ...next.get('malware_model')!.results],
                }
              : next.get(item.key);
          // Only sections that were on the page before this one gain the new results.
          if (item.page !== page - 1 || (only && item.key !== only)) return item;
          if (!more) return { ...item, page, pageCount: Math.min(item.pageCount, page - 1), hasMore: false };
          const results = appendUnique(item.results, more.results);
          // IOC: a page that adds nothing new ends the list (the web app's rule).
          const hasMore = only ? results.length > item.results.length : page < item.pageCount;
          return { ...item, results, page, total: more.total ?? item.total, hasMore };
        });
        return { ...current, sections };
      });
    } catch (error) {
      if (!isAborted(error)) throw error;
    } finally {
      if (request.current === controller) setLoadingMore(null);
    }
  };

  /**
   * New IOC filters for the results shown: only the Stealers tab is fetched again (the Stealers row
   * doesn't change Threats), and Threats keeps its results.
   */
  const refineStealers = async (filters: SearchFilters) => {
    if (state.status !== 'done' || state.mode !== 'ioc') return;
    const input: SearchInput = { query: state.query, mode: 'ioc', filters };
    const controller = start();
    setLoadingMore(null);
    setRefining(true);
    setState({ ...state, filters });
    try {
      const fresh = readPage(await fetchPage(input, 1, controller.signal, 'stealer_model'), 1).get('stealer_model');
      setState((current) => {
        if (current.status !== 'done' || current.filters !== filters) return current;
        const others = current.sections.filter((item) => item.key !== 'stealer_model');
        return { ...current, sections: fresh ? [fresh, ...others] : others };
      });
    } catch (error) {
      if (!isAborted(error)) throw error;
    } finally {
      if (request.current === controller) setRefining(false);
    }
  };

  const reset = () => {
    request.current?.abort();
    setLoadingMore(null);
    setRefining(false);
    setState({ status: 'idle' });
  };

  return { state, loadingMore, refining, search, loadMore, refineStealers, reset };
}
