import { useEffect, useEffectEvent, useState } from 'react';

import { useRequest } from '@/hooks/use-check';

/** The same was scanned before. `choose` takes whether to scan again, or nothing when the question is dismissed. */
export type EarlierScan = { scannedAt?: string; choose: (again?: boolean) => void };

export type ScanState<Result, Progress> =
  | { status: 'idle' }
  /** `scan` once it turns out to be one that takes a while. */
  | { status: 'loading'; query: string; scan?: Progress; earlier?: EarlierScan }
  | ({ status: 'done'; query: string } & Result)
  | { status: 'error'; query: string; fresh: boolean; error: unknown };

type RunOptions<Progress> = {
  signal: AbortSignal;
  fresh: boolean;
  onEarlier?: (scannedAt?: string) => Promise<boolean>;
  onProgress: (scan: Progress) => void;
};

/**
 * A screen's scan (`services/scan-job.ts`). A new one replaces the one before, and leaving the screen stops
 * it. `initial` is scanned at once; its earlier result is shown without asking.
 */
export function useScan<Result extends object, Progress = never>(
  run: (query: string, options: RunOptions<Progress>) => Promise<Result>,
  initial = '',
) {
  const [state, setState] = useState<ScanState<Result, Progress>>(
    initial ? { status: 'loading', query: initial } : { status: 'idle' },
  );
  const request = useRequest();

  const clear = () => {
    request.stop();
    setState({ status: 'idle' });
  };

  const follow = (query: string, fresh: boolean, asks: boolean) => {
    const signal = request.begin();
    const show = (next: ScanState<Result, Progress>) => {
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
    run(query, {
      signal,
      fresh,
      onEarlier: asks ? onEarlier : undefined,
      onProgress: (scan) => show({ status: 'loading', query, scan }),
    })
      .then((result) => show({ status: 'done', query, ...result }))
      .catch((error: unknown) => show({ status: 'error', query, fresh: again, error }));
  };

  const start = useEffectEvent(() => {
    if (initial) follow(initial, false, false);
  });
  useEffect(() => start(), []);

  /** `fresh` scans again, where the server would show an earlier scan. */
  const search = (query: string, fresh = false) => {
    setState({ status: 'loading', query });
    follow(query, fresh, true);
  };

  return { state, search, clear };
}
