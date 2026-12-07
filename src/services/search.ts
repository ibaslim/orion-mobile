/**
 * Phase 2 global search (spec §4). The query parameter name and body shape are placeholders
 * until the backend schemas are confirmed; see types/search.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';
import type { ConsolidatedSearchRequest } from '@/types/search';

/** Pass a screen's or query library's signal so stale searches are cancelled. */
interface SearchOptions {
  signal?: AbortSignal;
}

export function getSuggestions<T = unknown>(query: string, { signal }: SearchOptions = {}): Promise<T> {
  return api.get<T>(ENDPOINTS.search.suggest, { query: { query }, signal });
}

export function getAutocomplete<T = unknown>(query: string, { signal }: SearchOptions = {}): Promise<T> {
  return api.get<T>(ENDPOINTS.search.autocomplete, { query: { query }, signal });
}

/** One search across every module the user can access. A read despite the POST, so it retries once. */
export function searchConsolidated<T = unknown>(
  request: ConsolidatedSearchRequest,
  { signal }: SearchOptions = {},
): Promise<T> {
  return api.post<T>(ENDPOINTS.search.consolidated, request, { signal, retries: 1 });
}

/** Search by indicator of compromise. */
export function searchConsolidatedIoc<T = unknown>(
  request: ConsolidatedSearchRequest,
  { signal }: SearchOptions = {},
): Promise<T> {
  return api.post<T>(ENDPOINTS.search.consolidatedIoc, request, { signal, retries: 1 });
}
