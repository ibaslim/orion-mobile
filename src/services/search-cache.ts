/**
 * Searches already answered, kept in memory so going back to one (switching IOC / Deep Search,
 * searching the same text again, re-applying the same filters) shows its results at once, with the
 * pages already loaded, instead of fetching thousands of records again.
 *
 * Memory only, on purpose: stealer-log results hold leaked passwords, which must not be written to
 * the device. Entries expire after a while, only the most recent few are kept, and the whole cache
 * is cleared when the signed-in screens go away (sign-out).
 */
import type { SearchFilters } from '@/constants/search-filters';
import type { SearchMode } from '@/services/search';

const MAX_ENTRIES = 6;
const TTL_MS = 10 * 60 * 1000;

type Entry<T> = { value: T; savedAt: number };

const entries = new Map<string, Entry<unknown>>();

/** One key per search: its mode, its text and the filters of its own tab. */
export function searchKey(mode: SearchMode, query: string, filters: SearchFilters): string {
  return JSON.stringify([mode, query.trim().toLowerCase(), mode === 'ioc' ? filters.ioc : filters.deep]);
}

export function readCachedSearch<T>(key: string): T | undefined {
  const entry = entries.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.savedAt > TTL_MS) {
    entries.delete(key);
    return undefined;
  }
  // Most recently used last, so the oldest is first to go.
  entries.delete(key);
  entries.set(key, entry);
  return entry.value as T;
}

export function saveCachedSearch<T>(key: string, value: T) {
  entries.delete(key);
  entries.set(key, { value, savedAt: Date.now() });
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
}

export function clearSearchCache() {
  entries.clear();
}
