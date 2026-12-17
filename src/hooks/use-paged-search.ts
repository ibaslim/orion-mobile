import { useEffect, useRef, useState } from 'react';

import { appendUnique } from '@/hooks/use-consolidated-search';
import { isApiError } from '@/services/api';
import { readCachedSearch, saveCachedSearch } from '@/services/search-cache';
import type { SearchResult } from '@/utils/search-results';

/** What is being searched. `fresh` asks the server even when the answer is saved. */
type Input<F> = { query: string; filters: F; fresh: boolean };

export type ResultPage = {
  results: SearchResult[];
  page: number;
  pageCount: number;
  hasMore: boolean;
  /** How many records match in all, when the server says. */
  total?: number;
};

/** Where a list comes from. Keep it stable between renders: a new one loads the list again. */
export type PagedSource<F> = {
  /** Names the source in the shared search cache. */
  key: string;
  noFilters: F;
  fetchPage: (search: { query: string; filters: F }, page: number, signal: AbortSignal) => Promise<ResultPage>;
};

/** An answer names the input it is for, so one for an earlier search is never shown. */
type Answer<F> = { input: Input<F> } & ({ status: 'done'; data: ResultPage } | { status: 'error'; error: unknown });

const cacheKey = <F>(source: PagedSource<F>, { query, filters }: Input<F>) =>
  JSON.stringify(['module', source.key, query.toLowerCase(), filters]);

/**
 * A module's list: records as soon as the screen opens (an empty search, as on the
 * web), then each search or filter change from its first page. A new search cancels the one before.
 * Answers are kept in the shared in-memory search cache with the pages loaded so far.
 */
export function usePagedSearch<F>(source: PagedSource<F>) {
  const [input, setInput] = useState<Input<F>>({ query: '', filters: source.noFilters, fresh: false });
  const [answer, setAnswer] = useState<Answer<F> | null>(null);
  const [moreFailed, setMoreFailed] = useState(false);
  /** The next page's request; the list asks several times as it nears its end. */
  const more = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async (): Promise<ResultPage> => {
      const saved = input.fresh ? undefined : readCachedSearch<ResultPage>(cacheKey(source, input));
      if (saved) return saved;
      const page = await source.fetchPage(input, 1, controller.signal);
      if (!controller.signal.aborted) saveCachedSearch(cacheKey(source, input), page);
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
  }, [source, input]);

  const current = answer?.input === input ? answer : null;

  const search = (query: string, filters: F, { fresh = false } = {}) => {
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
      const next = await source.fetchPage(input, data.page + 1, controller.signal);
      if (controller.signal.aborted) return;
      const results = appendUnique(data.results, next.results);
      // A page that adds nothing ends the list: the list wouldn't grow, so it would never ask again.
      const merged: ResultPage = {
        ...next,
        total: next.total ?? data.total,
        results,
        hasMore: next.hasMore && results.length > data.results.length,
      };
      saveCachedSearch(cacheKey(source, input), merged);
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
