import { useEffect, useRef, useState } from 'react';

import { NO_MODULE_FILTERS, type ModuleFilters } from '@/constants/module-filters';
import type { ReportModule } from '@/constants/report-modules';
import { appendUnique } from '@/hooks/use-consolidated-search';
import { isApiError } from '@/services/api';
import { searchModule } from '@/services/module-search';
import { readCachedSearch, saveCachedSearch } from '@/services/search-cache';
import type { RawSearchResult } from '@/types/search';
import { toSearchResult, type SearchResult } from '@/utils/search-results';

/** What is being searched. `fresh` asks the server even when the answer is saved. */
type Input = { query: string; filters: ModuleFilters; fresh: boolean };

type Page = { results: SearchResult[]; page: number; pageCount: number; hasMore: boolean };

/** An answer names the input it is for, so one for an earlier search is never shown. */
type Answer = { input: Input } & ({ status: 'done'; data: Page } | { status: 'error'; error: unknown });

const cacheKey = (module: ReportModule, { query, filters }: Input) =>
  JSON.stringify(['module', module.key, query.toLowerCase(), filters]);

/** The record's own kind when the module mixes several, else the module's. */
const sectionOf = (module: ReportModule, record: RawSearchResult) =>
  module.recordSections?.find((section) => section === record.rank_index) ?? module.section;

async function fetchPage(
  module: ReportModule,
  { query, filters }: Input,
  page: number,
  signal: AbortSignal,
): Promise<Page> {
  const response = await searchModule(module, query, page, filters, { signal });
  const raw = response.Result ?? [];
  // Page_Count can be fractional, as in the other searches.
  const pageCount = Math.max(page, Math.ceil(Number(response.Page_Count)) || 1);
  const results = appendUnique(
    [],
    raw.map((record, index) => toSearchResult(record, sectionOf(module, record), (page - 1) * 100_000 + index)),
  );
  if (module.newestFirst) results.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  return {
    results,
    page,
    pageCount,
    hasMore: raw.length > 0 && page < pageCount,
  };
}

/**
 * A report module's list: records as soon as the screen opens (an empty search, as on the
 * web), then each search or filter change from its first page. A new search cancels the one before.
 * Answers are kept in the shared in-memory search cache with the pages loaded so far.
 */
export function useModuleSearch(module: ReportModule) {
  const [input, setInput] = useState<Input>({ query: '', filters: NO_MODULE_FILTERS, fresh: false });
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [moreFailed, setMoreFailed] = useState(false);
  /** The next page's request; the list asks several times as it nears its end. */
  const more = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async (): Promise<Page> => {
      const saved = input.fresh ? undefined : readCachedSearch<Page>(cacheKey(module, input));
      if (saved) return saved;
      const page = await fetchPage(module, input, 1, controller.signal);
      if (!controller.signal.aborted) saveCachedSearch(cacheKey(module, input), page);
      return page;
    };
    load()
      .then((data) => {
        if (!controller.signal.aborted) setAnswer({ input, status: 'done', data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setAnswer({ input, status: 'error', error });
      });
    return () => {
      controller.abort();
      more.current?.abort();
      more.current = null;
    };
  }, [module, input]);

  const current = answer?.input === input ? answer : null;

  const search = (query: string, filters: ModuleFilters, { fresh = false } = {}) => {
    setMoreFailed(false);
    setInput({ query, filters, fresh });
  };

  const loadMore = async () => {
    if (current?.status !== 'done' || !current.data.hasMore || more.current) return;
    const { data } = current;
    const controller = new AbortController();
    more.current = controller;
    setMoreFailed(false);
    try {
      const next = await fetchPage(module, input, data.page + 1, controller.signal);
      if (controller.signal.aborted) return;
      const results = appendUnique(data.results, next.results);
      // A page that adds nothing ends the list: the list wouldn't grow, so it would never ask again.
      const merged: Page = { ...next, results, hasMore: next.hasMore && results.length > data.results.length };
      saveCachedSearch(cacheKey(module, input), merged);
      setAnswer({ input, status: 'done', data: merged });
    } catch (error) {
      if (!controller.signal.aborted && !(isApiError(error) && error.kind === 'aborted')) setMoreFailed(true);
    }
    // Not in `finally`: the React Compiler doesn't optimise components and hooks that use it.
    if (more.current === controller) more.current = null;
  };

  return {
    query: input.query,
    filters: input.filters,
    data: current?.status === 'done' ? current.data : undefined,
    error: current?.status === 'error' ? current.error : undefined,
    loading: current === null,
    moreFailed,
    search,
    loadMore,
  };
}
