import { useEffect, useState } from 'react';

import type { ScanAnswer, ScanChoice, ScanOptions } from '@/services/scan-job';

/** `choice` answers the server's question about something scanned before; left out, it may ask. */
type Input = { query: string; choice?: ScanChoice };
/** An answer names the input it is for, so one for an earlier scan is never shown. */
type Answer<T> = { input: Input } & (ScanAnswer<T> | { error: unknown });

export type ScanState<T> =
  | { status: 'idle' }
  /** Not something this scan takes, so the server wasn't asked. */
  | { status: 'invalid' }
  | { status: 'loading' }
  /** Scanned before: use that result, or scan again? `PreviousScanDialog` asks. */
  | { status: 'confirm'; message: string }
  | { status: 'done'; result: T }
  | { status: 'error'; error: unknown };

type ScanSource<T> = {
  /** Keep it stable between renders: a new function scans again. */
  run: (query: string, options: ScanOptions) => Promise<ScanAnswer<T>>;
  /** Whether the text can be scanned at all; anything when left out. */
  accepts?: (query: string) => boolean;
  /** Scanned at once when given. */
  initial?: string;
};

/** An Entity Lookup screen's scan. A new one cancels the one before. */
export function useScan<T>({ run, accepts, initial = '' }: ScanSource<T>) {
  const [input, setInput] = useState<Input>({ query: initial });
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const valid = input.query !== '' && (!accepts || accepts(input.query));

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    run(input.query, { signal: controller.signal, choice: input.choice })
      .then((found) => {
        if (!controller.signal.aborted) setAnswer({ input, ...found });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setAnswer({ input, error });
      });
    return () => controller.abort();
  }, [run, input, valid]);

  let state: ScanState<T> = { status: 'loading' };
  if (!input.query) state = { status: 'idle' };
  else if (!valid) state = { status: 'invalid' };
  else if (answer?.input === input) {
    if ('result' in answer) state = { status: 'done', result: answer.result };
    else if ('previous' in answer) state = { status: 'confirm', message: answer.previous.message };
    else state = { status: 'error', error: answer.error };
  }

  /** Answers the question once: the dialog also reports its closing after "Run again", which must change nothing. */
  const choose = (choice: ScanChoice) =>
    setInput((current) => (current === input ? { query: input.query, choice } : current));

  return {
    state,
    scan: (query: string) => setInput({ query }),
    retry: () => setInput({ query: input.query }),
    clear: () => setInput({ query: '' }),
    runAgain: () => choose('new'),
    showPrevious: () => {
      if (answer && 'previous' in answer) choose({ scanId: answer.previous.scanId });
    },
  };
}
