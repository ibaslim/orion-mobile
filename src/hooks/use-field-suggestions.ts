import { useEffect, useState } from 'react';

import type { FieldLookup } from '@/constants/module-filters';
import { getFieldSuggestions } from '@/services/module-search';

/** Wait after the last keystroke before asking, so typing a word sends one request, not one per letter. */
const DEBOUNCE_MS = 250;

/**
 * The server's values for a filter field while `enabled`: those matching `text`, or its
 * usual ones when empty, as the web's dropdown lists on opening. Failures just show none.
 */
export function useFieldSuggestions(lookup: FieldLookup, text: string, enabled: boolean): string[] {
  const [answer, setAnswer] = useState<{ for: string; values: string[] } | null>(null);
  const query = text.trim();

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        getFieldSuggestions(lookup, query, { signal: controller.signal })
          .then((values) => setAnswer({ for: query, values }))
          .catch(() => undefined);
      },
      query ? DEBOUNCE_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, lookup, query]);

  // Only the answer for the current text: stale ones disappear as soon as the text changes.
  return enabled && answer?.for === query ? answer.values : [];
}
