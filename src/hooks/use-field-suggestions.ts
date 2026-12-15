import { useEffect, useState } from 'react';

import type { ExploitLookup } from '@/constants/module-filters';
import { getExploitSuggestions } from '@/services/module-search';

/** Wait after the last keystroke before asking, so typing a word sends one request, not one per letter. */
const DEBOUNCE_MS = 250;

/**
 * The server's values for an exploit filter field while `enabled`: those matching `text`, or its
 * usual ones when empty, as the web's dropdown lists on opening. Failures just show none.
 */
export function useFieldSuggestions(field: ExploitLookup, text: string, enabled: boolean): string[] {
  const [answer, setAnswer] = useState<{ for: string; values: string[] } | null>(null);
  const query = text.trim();

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        getExploitSuggestions(field, query, { signal: controller.signal })
          .then((values) => setAnswer({ for: query, values }))
          .catch(() => undefined);
      },
      query ? DEBOUNCE_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, field, query]);

  // Only the answer for the current text: stale ones disappear as soon as the text changes.
  return enabled && answer?.for === query ? answer.values : [];
}
