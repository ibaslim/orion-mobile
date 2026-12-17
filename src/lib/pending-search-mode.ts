/** A search mode picked from the menu inside a module, for Home to switch to when it comes back into view. */
import type { SearchMode } from '@/services/search';

let pending: SearchMode | null = null;

export function setPendingSearchMode(mode: SearchMode) {
  pending = mode;
}

/** Returns it once, then forgets it. */
export function takePendingSearchMode(): SearchMode | null {
  const mode = pending;
  pending = null;
  return mode;
}
