import { useEffect, useRef, useState } from 'react';

import { checkDomain, checkEmail, checkSelector } from '@/services/dkim';
import type { DomainReport, EmailReport, Selector, SelectorCheck } from '@/utils/dkim';

/** Selectors are checked this many at a time: the server refuses a user's fourth scan of some kinds. */
const AT_ONCE = 3;

export type SelectorState = Selector & {
  status: 'waiting' | 'checking' | 'done' | 'error';
  check?: SelectorCheck;
  error?: unknown;
};

type DomainState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; domain: string; report: DomainReport; selectors: SelectorState[] }
  | { status: 'error'; domain: string; selector: string; error: unknown };

type EmailState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; report: EmailReport }
  | { status: 'error'; headers: string; error: unknown };

/** One request at a time: a new one stops the one before, and so does leaving the screen. */
function useRequest() {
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

/** A domain's mail records. Without a selector, those found are then checked one after another. */
export function useDomainCheck() {
  const [state, setState] = useState<DomainState>({ status: 'idle' });
  const request = useRequest();

  const checkOne = async (domain: string, name: string, signal: AbortSignal) => {
    const patch = (change: Partial<SelectorState>) => {
      if (signal.aborted) return;
      setState((now) =>
        now.status === 'done'
          ? { ...now, selectors: now.selectors.map((item) => (item.name === name ? { ...item, ...change } : item)) }
          : now,
      );
    };
    patch({ status: 'checking', error: undefined });
    try {
      const { check } = await checkSelector(domain, name, signal);
      patch({ status: 'done', check });
    } catch (error) {
      patch({ status: 'error', error });
    }
  };

  const checkAll = (domain: string, names: string[], signal: AbortSignal) => {
    const queue = [...names];
    const work = async () => {
      for (let name = queue.shift(); name !== undefined && !signal.aborted; name = queue.shift()) {
        await checkOne(domain, name, signal);
      }
    };
    for (let worker = 0; worker < AT_ONCE; worker += 1) void work();
  };

  const run = (domain: string, selector: string) => {
    const signal = request.begin();
    const show = (next: DomainState) => {
      if (!signal.aborted) setState(next);
    };
    show({ status: 'loading' });
    const answer = selector
      ? checkSelector(domain, selector, signal).then(({ report, check }) =>
          show({ status: 'done', domain, report, selectors: [{ name: selector, status: 'done', check }] }),
        )
      : checkDomain(domain, signal).then((report) => {
          const { selectors } = report;
          show({ status: 'done', domain, report, selectors: selectors.map((item) => ({ ...item, status: 'waiting' })) });
          checkAll(domain, selectors.map(({ name }) => name), signal);
        });
    answer.catch((error: unknown) => show({ status: 'error', domain, selector, error }));
  };

  /** Checks one again after it failed. */
  const retry = (name: string) => {
    const signal = request.signal();
    if (state.status === 'done' && signal) void checkOne(state.domain, name, signal);
  };

  const clear = () => {
    request.stop();
    setState({ status: 'idle' });
  };

  return { state, run, retry, clear };
}

/** What an email's headers say about it. */
export function useEmailCheck() {
  const [state, setState] = useState<EmailState>({ status: 'idle' });
  const request = useRequest();

  const run = (headers: string) => {
    const signal = request.begin();
    const show = (next: EmailState) => {
      if (!signal.aborted) setState(next);
    };
    show({ status: 'loading' });
    checkEmail(headers, signal)
      .then((report) => show({ status: 'done', report }))
      .catch((error: unknown) => show({ status: 'error', headers, error }));
  };

  const clear = () => {
    request.stop();
    setState({ status: 'idle' });
  };

  return { state, run, clear };
}
