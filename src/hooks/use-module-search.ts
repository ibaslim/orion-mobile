import { useMemo } from 'react';

import { NO_MODULE_FILTERS, type ModuleFilters } from '@/constants/module-filters';
import { moduleAt, type ReportModule } from '@/constants/report-modules';
import { appendUnique } from '@/hooks/use-consolidated-search';
import { usePagedSearch, type PagedSource, type ResultPage } from '@/hooks/use-paged-search';
import { searchModule } from '@/services/module-search';
import type { RawSearchResult } from '@/types/search';
import { toSearchResult } from '@/utils/search-results';

/** The record's own kind when the module mixes several, else the module's. */
const sectionOf = (module: ReportModule, record: RawSearchResult) =>
  module.recordSections?.find((section) => section === record.rank_index) ?? module.section;

async function fetchPage(
  base: ReportModule,
  { query, filters }: { query: string; filters: ModuleFilters },
  page: number,
  signal: AbortSignal,
): Promise<ResultPage> {
  const module = moduleAt(base, filters.section);
  const response = await searchModule(base, query, page, filters, { signal });
  const raw = response.Result ?? [];
  // Page_Count can be fractional, as in the other searches.
  const pageCount = Math.max(page, Math.ceil(Number(response.Page_Count)) || 1);
  const results = appendUnique(
    [],
    raw.map((record, index) => {
      const result = toSearchResult(record, sectionOf(module, record), (page - 1) * 100_000 + index);
      return module.reportType ? { ...result, reportType: module.reportType } : result;
    }),
  );
  if (module.newestFirst) results.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  return {
    results,
    page,
    pageCount,
    hasMore: raw.length > 0 && page < pageCount,
  };
}

/** A report module's list, as its screen shows it. */
export function useModuleSearch(module: ReportModule) {
  const source = useMemo<PagedSource<ModuleFilters>>(
    () => ({
      key: module.key,
      noFilters: { ...NO_MODULE_FILTERS, section: module.sections?.[0].value ?? NO_MODULE_FILTERS.section },
      fetchPage: (search, page, signal) => fetchPage(module, search, page, signal),
    }),
    [module],
  );
  return usePagedSearch(source);
}
