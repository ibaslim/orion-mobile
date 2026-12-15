/** The last searches, newest first, kept on this device. Only the query text is saved, no results. */
import { SETTING_KEYS } from '@/constants/storage-keys';
import { readSetting, writeSetting } from '@/lib/storage';

const MAX_RECENT = 10;

export async function loadRecentSearches(): Promise<string[]> {
  const saved = await readSetting<unknown>(SETTING_KEYS.recentSearches);
  return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT) : [];
}

/** Puts `query` first, without duplicates (case ignored), and saves the list. Returns the new list. */
export function addRecentSearch(recent: readonly string[], query: string): string[] {
  const next = [query, ...recent.filter((item) => item.toLowerCase() !== query.toLowerCase())].slice(0, MAX_RECENT);
  void writeSetting(SETTING_KEYS.recentSearches, next).catch(() => undefined);
  return next;
}

export function clearRecentSearches(): string[] {
  void writeSetting(SETTING_KEYS.recentSearches, []).catch(() => undefined);
  return [];
}
