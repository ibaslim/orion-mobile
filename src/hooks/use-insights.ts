import { useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/services/api';
import { getInsights } from '@/services/insights';
import { toast } from '@/services/toast';
import type { HomeInsights } from '@/types/insights';

export type InsightsState =
  | { status: 'loading' }
  | { status: 'done'; insights: HomeInsights }
  | { status: 'error'; message: string };

/** Home's insights, fetched when it opens and kept while it is mounted. */
export function useInsights() {
  const [state, setState] = useState<InsightsState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const request = useRef<AbortController | null>(null);

  /** `onError` decides what a failure shows: the error panel, or a toast over the figures already there. */
  const load = (onError: (message: string) => void) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    getInsights({ signal: controller.signal })
      .then((insights) => {
        if (!controller.signal.aborted) setState({ status: 'done', insights });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) onError(getErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setRefreshing(false);
      });
  };

  const showError = (message: string) => setState({ status: 'error', message });

  useEffect(() => {
    load(showError);
    return () => request.current?.abort();
    // Once, when Home opens.
  }, []);

  const retry = () => {
    setState({ status: 'loading' });
    load(showError);
  };

  /** Pull to refresh: the figures stay up while new ones load. */
  const refresh = () => {
    setRefreshing(true);
    load(state.status === 'done' ? (message) => toast.failure(message) : showError);
  };

  return { state, refreshing, retry, refresh };
}
