import { useEffect, useState } from 'react';

import { isApiError } from '@/services/api';
import { getCtiGraph } from '@/services/cti-graph';
import type { CtiGraph, GraphQuery } from '@/utils/cti-graph';

/** The graph for a query, up to `limit` reports. The one before stays while more of the same is asked for. */
export function useCtiGraph(query: GraphQuery, limit: number) {
  const key = JSON.stringify(query);
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState<{ key: string; limit: number; graph: CtiGraph }>();
  const [failed, setFailed] = useState<{ key: string; limit: number; attempt: number; error: unknown }>();

  useEffect(() => {
    const controller = new AbortController();
    getCtiGraph(JSON.parse(key) as GraphQuery, limit, { signal: controller.signal })
      .then((graph) => {
        if (!controller.signal.aborted) setDone({ key, limit, graph });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (isApiError(error) && error.kind === 'aborted')) return;
        setFailed({ key, limit, attempt, error });
      });
    return () => controller.abort();
  }, [key, limit, attempt]);

  const current = done?.key === key ? done : undefined;
  const error =
    failed && failed.key === key && failed.limit === limit && failed.attempt === attempt ? failed.error : undefined;
  return {
    graph: current?.graph,
    loading: current?.limit !== limit && error === undefined,
    error,
    retry: () => setAttempt((value) => value + 1),
  };
}
