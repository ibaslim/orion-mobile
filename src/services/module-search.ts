import { ENDPOINTS } from '@/constants/endpoints';
import type { FieldLookup, ModuleFilters } from '@/constants/module-filters';
import { moduleAt, type ReportModule } from '@/constants/report-modules';
import { subscribeTenantDomain } from '@/lib/tenant-domain';
import { api } from '@/services/api';
import type { RawSearchSection } from '@/types/search';

/**
 * One page of a report module, with the body the web's `fetchSearchResults` builds. An empty
 * `q` lists records without searching, as the web's page does when it opens. Filters are added only
 * when set. A read despite the POST, so it retries once.
 */
export function searchModule(
  base: ReportModule,
  q: string,
  page: number,
  filters: ModuleFilters,
  { signal }: { signal?: AbortSignal } = {},
): Promise<Partial<RawSearchSection>> {
  const module = moduleAt(base, filters.section);
  const category = filters.section === 'all' ? undefined : (module.category ?? filters.section);
  return api.post<Partial<RawSearchSection>>(
    module.endpoint,
    {
      q,
      page,
      ...module.body,
      // A threat type narrows All, so it never meets a section's own `content`.
      ...(filters.threatType !== 'all' ? { content: filters.threatType } : {}),
      ...(category ? { category } : {}),
      ...(category && module.sectionIsContent ? { content: category } : {}),
      ...(filters.platform !== 'all' ? { platform: filters.platform } : {}),
      matchtype: filters.match,
      must: true,
      entity_filter: {},
      ...(filters.network !== 'all' ? { network: filters.network } : {}),
      ...(filters.daterange ? { daterange: filters.daterange } : {}),
      ...(filters.contentType !== 'all' ? { m_content_type: filters.contentType } : {}),
      ...(filters.safe !== 'yes' ? { safe: filters.safe } : {}),
      ...knownFields(module, filters.fields),
    },
    { signal, retries: 1 },
  );
}

/** How many suggested values fit under a filter field with the keyboard open. */
const MAX_VALUES = 5;

/** The answers of `FieldLookup.from` endpoints: whole lists, so each is asked once and searched here. */
const options = new Map<string, Record<string, unknown>>();
// Another server has its own lists.
subscribeTenantDomain(() => options.clear());

const optionsOf = ({ from }: FieldLookup): string[] => {
  const values = from && options.get(from.endpoint)?.[from.list];
  return Array.isArray(values)
    ? values.filter((value): value is string => typeof value === 'string' && value.trim() !== '')
    : [];
};

/** A family without its platform, as the web names it: "win.emotet" → "emotet". */
const shortName = (value: string) => value.replace(/^[^.]+\./, '');

/**
 * The module's own fields as sent. These are matched exactly, so "russia" or "emotet" typed and not
 * picked from the suggestions becomes the server's "Russia" or "win.emotet" when it is in the list.
 */
function knownFields(module: ReportModule, fields: ModuleFilters['fields']): ModuleFilters['fields'] {
  const next = { ...fields };
  for (const lookup of module.lookups ?? []) {
    const typed = next[lookup.key]?.toLowerCase();
    if (!typed || !lookup.from) continue;
    const values = optionsOf(lookup);
    next[lookup.key] =
      values.find((value) => value === next[lookup.key]) ??
      values.find((value) => value.toLowerCase() === typed) ??
      (lookup.key === 'family' ? values.find((value) => shortName(value).toLowerCase() === typed) : undefined) ??
      next[lookup.key];
  }
  return next;
}

/** Values of a filter field matching `q`, those starting with it first, or its first ones when empty. */
export async function getFieldSuggestions(
  lookup: FieldLookup,
  q: string,
  { signal }: { signal?: AbortSignal } = {},
): Promise<string[]> {
  if (lookup.from) {
    const { endpoint } = lookup.from;
    if (!options.has(endpoint)) {
      options.set(endpoint, (await api.get<Record<string, unknown> | null>(endpoint, { signal })) ?? {});
    }
    const typed = q.toLowerCase();
    const matches = optionsOf(lookup).filter((value) => value.toLowerCase().includes(typed));
    const starts = (value: string) =>
      value.toLowerCase().startsWith(typed) || (lookup.key === 'family' && shortName(value).toLowerCase().startsWith(typed));
    return [...new Set([...matches.filter(starts), ...matches])].slice(0, MAX_VALUES);
  }
  const body = await api.get<{ values?: unknown } | null>(ENDPOINTS.search.exploitSuggestions, {
    query: { field: lookup.key, q, limit: q ? 25 : 20 },
    signal,
  });
  const values = Array.isArray(body?.values) ? body.values : [];
  return [...new Set(values.filter((value): value is string => typeof value === 'string' && value.trim() !== ''))].slice(
    0,
    MAX_VALUES,
  );
}
