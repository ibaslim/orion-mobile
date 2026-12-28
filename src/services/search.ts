/**
 * Phase 2 global search (spec §4). The body copies what the web app sends; see types/search for
 * the response shape.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import {
  NO_FILTERS,
  type DeepFilters,
  type IocFilters,
} from '@/constants/search-filters';
import { api, isApiError } from '@/services/api';
import type {
  ConsolidatedSearchRequest,
  ConsolidatedSearchResponse,
  RawSearchResult,
  RawSearchSection,
  StealerIocRequest,
} from '@/types/search';
import { toIocQuery } from '@/utils/ioc-builder';

/** The two searches (the Search and IOC tabs), as the web app's search page names its tabs. */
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

/** The body the IOC endpoint takes, as the web app sends it: `ioc` says what to look for, and `q` stays empty. */
function toIocBody(ioc: string, page: number, { daterange }: IocFilters): StealerIocRequest {
  return {
    q: '',
    page,
    matchtype: 'or',
    ...(ioc ? { ioc } : {}),
    entity_filter: {},
    must: true,
    ...(daterange ? { daterange } : {}),
  };
}

/**
 * A page of leaked logins (`POST /api/search/stealer/ioc`), narrowed on the Stealerlogs screen by the
 * password scheme. An empty `q` lists every record, as the web's Stealer logs page does when it opens.
 */
export async function searchStealers(
  { q, page = 1 }: ConsolidatedSearchRequest,
  filters: IocFilters = NO_FILTERS.ioc,
  { signal }: SearchOptions = {},
): Promise<RawSearchSection | undefined> {
  const { password } = filters;
  const schemed = Object.values(password).some((value) => value !== null && value !== false);
  const body = await api.post<unknown>(
    ENDPOINTS.search.stealerIoc,
    { ...toIocBody(toIocQuery(q), page, filters), ...(schemed ? { password_schema: password } : {}) },
    { signal, retries: 1 },
  );
  return isSection(body) ? body : undefined;
}

/**
 * IOC: an indicator (email, domain, username, IP…) looked up in stealer logs, as the Stealers tab of
 * the web app's IOC search does.
 */
export async function searchIoc(
  request: ConsolidatedSearchRequest,
  filters: IocFilters = NO_FILTERS.ioc,
  options: SearchOptions = {},
): Promise<ConsolidatedSearchResponse> {
  return { stealer_model: await searchStealers(request, filters, options) };
}
