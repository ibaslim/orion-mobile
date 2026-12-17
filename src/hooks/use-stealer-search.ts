import { NO_FILTERS, type IocFilters } from '@/constants/search-filters';
import { appendUnique } from '@/hooks/use-consolidated-search';
import { usePagedSearch, type PagedSource } from '@/hooks/use-paged-search';
import { searchStealers } from '@/services/search';
import { toSearchResult } from '@/utils/search-results';

const STEALERS: PagedSource<IocFilters> = {
  key: 'stealerlogs',
  noFilters: NO_FILTERS.ioc,
  fetchPage: async ({ query, filters }, page, signal) => {
    const response = await searchStealers({ q: query, page }, filters, { signal });
    const raw = response?.Result ?? [];
    const total = Number(response?.Total_Hits);
    return {
      // A page can repeat a record; each is kept once, so the list's rows have unique keys.
      results: appendUnique(
        [],
        raw.map((record, index) => toSearchResult(record, 'stealer_model', (page - 1) * 100_000 + index)),
      ),
      page,
      pageCount: Math.max(page, Math.ceil(Number(response?.Page_Count)) || 1),
      // As on the web, more is offered until a page adds nothing new, whatever Page_Count says.
      hasMore: raw.length > 0,
      total: total > 0 ? total : undefined,
    };
  },
};

/** The Stealerlogs screen's list: leaked logins, kept in memory only since they hold passwords. */
export const useStealerSearch = () => usePagedSearch(STEALERS);
