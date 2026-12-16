/**
 * Phase 2 global search (spec §4). The body copies what the web app sends; see types/search for
 * the response shape.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import {
  NO_FILTERS,
  STEALER_FILTERS,
  type DeepFilters,
  type IocFilters,
  type StealerFilter,
} from '@/constants/search-filters';
import { api, isApiError } from '@/services/api';
import type {
  ConsolidatedSearchRequest,
  ConsolidatedSearchResponse,
  RawSearchResult,
  RawSearchSection,
  StealerIocRequest,
} from '@/types/search';

/** The two searches on Home, as the web app's search page names its tabs. */
export type SearchMode = 'ioc' | 'deep';

/** Deep Search sends the tab the web app's search page has open. */
const DEEP_SEARCH_TAB = 'Deep Search';

/** Pass a screen's or query library's signal so stale searches are cancelled. */
interface SearchOptions {
  signal?: AbortSignal;
}

const MAX_SUGGESTIONS = 6;
/** Fields a suggestion object may keep its text in. */
const SUGGESTION_FIELDS = ['value', 'text', 'label', 'title', 'name', 'query', 'q', 'suggestion', 'm_title'];

/**
 * Pulls suggestion texts out of the autocomplete response. Its shape isn't documented, so this
 * accepts a list of strings, a list of objects with a text field, or an object wrapping such a list.
 */
function readSuggestions(body: unknown): string[] {
  const texts: string[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 3 || texts.length >= MAX_SUGGESTIONS * 2) return;
    if (typeof value === 'string') {
      if (value.trim()) texts.push(value.trim());
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
    } else if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const field = SUGGESTION_FIELDS.find((key) => typeof record[key] === 'string');
      if (field) visit(record[field], depth + 1);
      else for (const item of Object.values(record)) if (Array.isArray(item)) visit(item, depth + 1);
    }
  };
  visit(body, 0);
  const unique = texts.filter(
    (text, index) => texts.findIndex((other) => other.toLowerCase() === text.toLowerCase()) === index,
  );
  return unique.slice(0, MAX_SUGGESTIONS);
}

/** Suggestions for what the user is typing. */
export async function getSuggestions(query: string, { signal }: SearchOptions = {}): Promise<string[]> {
  return readSuggestions(await api.get<unknown>(ENDPOINTS.search.autocomplete, { query: { q: query }, signal }));
}

/**
 * The web app's Deep Search body, with the page as a string. Filters (network type, creation date,
 * platform) are added only when set, so a search without them sends exactly what the web app sends.
 */
function toBody({ q, page = 1 }: ConsolidatedSearchRequest, filters: DeepFilters) {
  const { daterange } = filters;
  return {
    q,
    page: String(page),
    tab: DEEP_SEARCH_TAB,
    entity_filter: {},
    must: true,
    ...(filters.network !== 'all' ? { network: filters.network } : {}),
    ...(daterange ? { daterange } : {}),
    ...(filters.platform !== 'all' ? { platform: filters.platform } : {}),
  };
}

/** What /api/search/apt-intel answers: its records and how many match. */
export type AptIntelResponse = { results: RawSearchResult[]; total: number };

/**
 * Actors & Malware for a Deep Search, as the web's `ExternalConsolidatedFeedService` asks for it
 * next to every consolidated search: the Deep Search body plus the filters, the first page of every
 * category, at least 100 records. The web shows nothing when it fails, so a failure here is an
 * empty answer, not an error.
 */
export async function searchAptIntel(
  q: string,
  filters: DeepFilters = NO_FILTERS.deep,
  { signal }: SearchOptions = {},
): Promise<AptIntelResponse> {
  try {
    const response = await api.post<{ Result?: RawSearchResult[] | null; Total_Hits?: number; Total_Groups?: number }>(
      ENDPOINTS.search.aptIntel,
      { ...toBody({ q }, filters), page: 1, category: 'all', platform_result_count: 100 },
      { signal, retries: 1 },
    );
    const results = Array.isArray(response?.Result) ? response.Result : [];
    return {
      results,
      total: Number(response?.Total_Hits ?? response?.Total_Groups ?? results.length) || results.length,
    };
  } catch (error) {
    if (isApiError(error) && error.kind === 'aborted') throw error;
    return { results: [], total: 0 };
  }
}

const isSection = (value: unknown): value is RawSearchSection =>
  typeof value === 'object' && value !== null && 'Result' in value;

/**
 * Deep Search: one search across every module the user can access (spec §4), narrowed by the
 * filters: dates, network, how the words match, and entities (company, domain, country). A read
 * despite the POST, so it retries once.
 */
export function searchConsolidated(
  request: ConsolidatedSearchRequest,
  filters: DeepFilters = NO_FILTERS.deep,
  { signal }: SearchOptions = {},
): Promise<ConsolidatedSearchResponse> {
  return api.post<ConsolidatedSearchResponse>(ENDPOINTS.search.consolidated, toBody(request, filters), {
    signal,
    retries: 1,
  });
}

/** Text that already uses the IOC field syntax ("m_domain:jon.com") is sent as typed. */
const IOC_FIELD_SYNTAX = /^m_[a-z_]+\s*:/i;

/**
 * The `ioc` query for what the user typed, as the web app's IOC search bar builds it with its "All"
 * field: the address scheme and "www." dropped, then each value searched in every field
 * ("m_search_all:jon"), keeping the && / || between several values.
 */
export function toIocQuery(query: string): string {
  const text = query
    .replace(/\bhttps?:\/\//gi, '')
    .replace(/\bwww\./gi, '')
    .replace(/\/$/, '')
    .trim();
  if (!text || IOC_FIELD_SYNTAX.test(text)) return text;
  return text
    .split(/\s*(\|\||&&)\s*/)
    .filter(Boolean)
    .map((part) => (part === '&&' || part === '||' ? part : `m_search_all:${part}`))
    .join(' ');
}

/** Base queries the Stealers row can narrow: any-field, domain, email or username searches. */
const STEALER_FILTERABLE = /m_(?:search_all|domain|email|username):/;

/** Whether the Stealers row applies to this query (the web app hides it otherwise). */
export function canFilterStealers(query: string): boolean {
  const ioc = toIocQuery(query);
  return !ioc || STEALER_FILTERABLE.test(ioc);
}

/**
 * The query with the Stealers row's term added after each field term, as the web app's
 * `applyStealerFilter` does: "m_search_all:a || m_search_all:b" with Password becomes
 * "m_search_all:a && m_password:* || m_search_all:b && m_password:*".
 */
export function withStealerFilter(ioc: string, filter: StealerFilter): string {
  const term = STEALER_FILTERS.find((option) => option.value === filter)?.term;
  if (!term) return ioc;
  // Nothing searched: every record that has the field.
  if (!ioc) return term;
  if (!STEALER_FILTERABLE.test(ioc)) return ioc;
  return ioc
    .split(/\s+/)
    .map((token) => (/^m_[a-z_]+:/.test(token) ? `${token} && ${term}` : token))
    .join(' ');
}

/** Whether this is a card search, which can be narrowed to full card numbers. */
export const isCardQuery = (query: string) => /m_creditcard:/i.test(query);

/** The body both IOC endpoints take, as the web app's IOC tab sends it. */
function toIocBody(q: string, ioc: string, page: number, { daterange }: IocFilters): StealerIocRequest {
  return { q, page, matchtype: 'or', ...(ioc ? { ioc } : {}), entity_filter: {}, must: true, ...(daterange ? { daterange } : {}) };
}

/**
 * A page of leaked logins (`POST /api/search/stealer/ioc`), narrowed by the row above the results and,
 * on the Stealerlogs screen, the password scheme and full card numbers. An empty `q` lists every
 * record, as the web's Stealer logs page does when it opens.
 */
export async function searchStealers(
  { q, page = 1 }: ConsolidatedSearchRequest,
  filters: IocFilters = NO_FILTERS.ioc,
  { signal }: SearchOptions = {},
): Promise<RawSearchSection | undefined> {
  const { password, fullBin, stealer } = filters;
  const query = toIocQuery(q);
  const ioc = withStealerFilter(fullBin ? query.replace(/m_creditcard:/gi, 'm_fullbin:') : query, stealer);
  const schemed = Object.values(password).some((value) => value !== null && value !== false);
  const body = await api.post<unknown>(
    ENDPOINTS.search.stealerIoc,
    { ...toIocBody(q, ioc, page, filters), ...(schemed ? { password_schema: password } : {}) },
    { signal, retries: 1 },
  );
  return isSection(body) ? body : undefined;
}

/** The IOC tab's two result tabs. */
export type IocTab = 'stealer_model' | 'threat_model';

/**
 * IOC: an indicator (email, domain, username, IP…) looked up the way the web app's IOC tab does,
 * with two requests and the same body (`{ q, page, matchtype: "or", ioc, entity_filter: {}, must: true }`,
 * plus `daterange` when set):
 * - **Stealers**: `POST /api/search/stealer/ioc`, leaked logins, narrowed by the Stealers row.
 * - **Threats**: `POST /api/search/consolidated/ioc`, records from every other index that name the
 *   indicator. The Stealers row doesn't apply to it.
 * Each answers `{ Result, Page_Count, Total_Hits }`. `only` fetches one of them (loading more, or
 * changing the Stealers row). A failed Threats request leaves Stealers shown; a failed Stealers
 * request fails the search.
 */
export async function searchIoc(
  { q, page = 1 }: ConsolidatedSearchRequest,
  filters: IocFilters = NO_FILTERS.ioc,
  { signal, only }: SearchOptions & { only?: IocTab } = {},
): Promise<ConsolidatedSearchResponse> {
  const ioc = toIocQuery(q);
  const stealers = only === 'threat_model' ? undefined : searchStealers({ q, page }, filters, { signal });
  const threats =
    only === 'stealer_model'
      ? undefined
      : api
          .post<unknown>(ENDPOINTS.search.consolidatedIoc, toIocBody(q, ioc, page, filters), { signal, retries: 1 })
          // With Stealers also asked for, a Threats failure (e.g. a missing licence) only hides the tab.
          .catch((error: unknown) => {
            if (only === 'threat_model' || (isApiError(error) && error.kind === 'aborted')) throw error;
            return undefined;
          });
  const [stealerBody, threatBody] = await Promise.all([stealers, threats]);
  return {
    ...(stealerBody ? { stealer_model: stealerBody } : {}),
    ...(isSection(threatBody) ? { threat_model: threatBody } : {}),
  };
}
