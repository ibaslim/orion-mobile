import { useEffect, useRef, useState } from 'react';

import type { Lookup } from '@/constants/lookups';
import { dropEntity, runLookup, type LookupResult, type ScanProgress } from '@/services/lookup';

/** The same was searched before. `choose` takes whether to scan again, or nothing when the question is dismissed. */
export type EarlierScan = { scannedAt?: string; choose: (again?: boolean) => void };

type State =
  | { status: 'idle' }
  /** `scan` once it turns out to be one that takes a while. */
  | { status: 'loading'; query: string; scan?: ScanProgress; earlier?: EarlierScan }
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

  const clear = () => {
    request.current?.abort();
    setState({ status: 'idle' });
  };

  /** `fresh` scans again, where the server would show an earlier scan. */
  const search = (query: string, fresh = false) => {
    request.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const show = (next: State) => {
      if (!signal.aborted) setState(next);
    };
    let again = fresh;
    const onEarlier = (scannedAt?: string) =>
      new Promise<boolean>((resolve) => {
        let answered = false;
        const choose = (choice?: boolean) => {
          if (answered || signal.aborted) return;
          answered = true;
          if (choice === undefined) {
            clear();
            return;
          }
          again = choice;
          show({ status: 'loading', query });
          resolve(choice);
        };
        show({ status: 'loading', query, earlier: { scannedAt, choose } });
      });
    show({ status: 'loading', query });
    runLookup(lookup, query, {
      signal,
      fresh,
      onEarlier,
      onProgress: (scan) => show({ status: 'loading', query, scan }),
    })
      .then((result) => show({ status: 'done', query, ...result }))
      .catch((error: unknown) => show({ status: 'error', query, fresh: again, error }));
  };

  return { state, search, clear };
}
