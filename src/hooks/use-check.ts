import { useEffect, useRef, useState } from 'react';

export type CheckState<Report> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; input: string; report: Report }
  | { status: 'error'; input: string; error: unknown };

/** One request at a time: a new one stops the one before, and so does leaving the screen. */
export function useRequest() {
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  const stop = () => current.current?.abort();
  const begin = () => {
    stop();
    current.current = new AbortController();
    return current.current.signal;
  };
  return { begin, stop, signal: () => current.current?.signal };
}

/** A check of one text that answers with one report. */
export function useCheck<Report>(check: (input: string, signal: AbortSignal) => Promise<Report>) {
  const [state, setState] = useState<CheckState<Report>>({ status: 'idle' });
  const request = useRequest();

  const run = (input: string) => {
    const signal = request.begin();
    const show = (next: CheckState<Report>) => {
      if (!signal.aborted) setState(next);
    };
    show({ status: 'loading' });
    check(input, signal)
      .then((report) => show({ status: 'done', input, report }))
      .catch((error: unknown) => show({ status: 'error', input, error }));
  };

  const clear = () => {
    request.stop();
    setState({ status: 'idle' });
  };

  return { state, run, clear };
}
