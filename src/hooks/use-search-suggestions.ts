import { useEffect, useState } from 'react';

import { getSuggestions } from '@/services/search';

/** Wait after the last keystroke before asking, so typing a word sends one request, not one per letter. */
const DEBOUNCE_MS = 250;
const MIN_LENGTH = 2;

/**
 * Suggestions for `text` while `enabled`. Each change cancels the request in flight, so a slow
 * answer for "li" never replaces the one for "liaq". Failures just show no suggestions.
 */
export function useSearchSuggestions(text: string, enabled: boolean): string[] {
  const [suggestions, setSuggestions] = useState<{ for: string; items: string[] }>({ for: '', items: [] });
  const query = text.trim();
  const active = enabled && query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getSuggestions(query, { signal: controller.signal })
        .then((items) => setSuggestions({ for: query, items }))
        .catch(() => undefined);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, query]);

  // Only the answer for the current text: stale ones disappear as soon as the text changes.
  return active && suggestions.for === query ? suggestions.items : [];
}
