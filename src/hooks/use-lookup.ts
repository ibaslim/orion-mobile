import { useEffect, useRef, useState } from 'react';

import type { Lookup } from '@/constants/lookups';
import { dropEntity, runLookup, type LookupResult, type ScanProgress } from '@/services/lookup';

type State =
  | { status: 'idle' }
  /** `scan` once it turns out to be one that takes a while. */
  | { status: 'loading'; query: string; scan?: ScanProgress }
  | ({ status: 'done'; query: string } & LookupResult)
  | { status: 'error'; query: string; fresh: boolean; error: unknown };

/** An Entity Lookup module's search. A new one replaces the one before, and leaving the screen stops it. */
export function useLookup(lookup: Lookup) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const request = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      request.current?.abort();
      dropEntity();
    },
    [],
  );

  /** `fresh` scans again, where the server would show an earlier scan. */
  const search = (query: string, fresh = false) => {
    request.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const show = (next: State) => {
      if (!signal.aborted) setState(next);
    };
    show({ status: 'loading', query });
    runLookup(lookup, query, {
      signal,
      fresh,
      onProgress: (scan) => show({ status: 'loading', query, scan }),
    })
      .then((result) => show({ status: 'done', query, ...result }))
      .catch((error: unknown) => show({ status: 'error', query, fresh, error }));
  };

  const clear = () => {
    request.current?.abort();
    setState({ status: 'idle' });
  };

  return { state, search, clear };
}
