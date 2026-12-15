import type { ModuleFilters } from '@/constants/module-filters';
import type { ReportModule } from '@/constants/report-modules';
import { api } from '@/services/api';
import type { RawSearchSection } from '@/types/search';

/**
 * One page of a report module, with the body the web's `fetchSearchResults` builds. An empty
 * `q` lists records without searching, as the web's page does when it opens. Filters are added only when set. A read despite the POST, so it retries once.
 */
export function searchModule(
  module: ReportModule,
  q: string,
  page: number,
  filters: ModuleFilters,
  { signal }: { signal?: AbortSignal } = {},
): Promise<Partial<RawSearchSection>> {
  return api.post<Partial<RawSearchSection>>(
    module.endpoint,
    {
      q,
      page,
      ...module.body,
      // A threat type narrows All, so it never meets a section's own `content`.
      ...(filters.threatType !== 'all' ? { content: filters.threatType } : {}),
      ...(filters.section !== 'all' ? { category: filters.section } : {}),
      ...(filters.section !== 'all' && module.sectionIsContent ? { content: filters.section } : {}),
      ...(filters.platform !== 'all' ? { platform: filters.platform } : {}),
      matchtype: filters.match,
      must: true,
      entity_filter: {},
      ...(filters.network !== 'all' ? { network: filters.network } : {}),
      ...(filters.daterange ? { daterange: filters.daterange } : {}),
      ...(filters.contentType !== 'all' ? { m_content_type: filters.contentType } : {}),
      ...(filters.safe !== 'yes' ? { safe: filters.safe } : {}),
    },
    { signal, retries: 1 },
  );
}
