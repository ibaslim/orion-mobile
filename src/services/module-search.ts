import { ENDPOINTS } from '@/constants/endpoints';
import type { ExploitLookup, ModuleFilters } from '@/constants/module-filters';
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
      ...filters.exploit,
    },
    { signal, retries: 1 },
  );
}

/** How many suggested values fit under a filter field with the keyboard open. */
const MAX_VALUES = 5;

/** Values of an Exploit filter field matching `q`, or its usual ones when empty, asked for as the web does. */
export async function getExploitSuggestions(
  field: ExploitLookup,
  q: string,
  { signal }: { signal?: AbortSignal } = {},
): Promise<string[]> {
  const body = await api.get<{ values?: unknown } | null>(ENDPOINTS.search.exploitSuggestions, {
    query: { field, q, limit: q ? 25 : 20 },
    signal,
  });
  const values = Array.isArray(body?.values) ? body.values : [];
  return [...new Set(values.filter((value): value is string => typeof value === 'string' && value.trim() !== ''))].slice(
    0,
    MAX_VALUES,
  );
}
