import { useEffect, useRef, useState } from 'react';

import { dropEntity, searchWantedList } from '@/services/wanted-list';
import type { Entity } from '@/utils/entity';

type State =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | { status: 'done'; query: string; results: Entity[] }
  | { status: 'error'; query: string; error: unknown };

/** The Wanted List's search. A new one cancels the one before; every search asks the server, as the lists change. */
export function useWantedSearch() {
  const [state, setState] = useState<State>({ status: 'idle' });
  const request = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      request.current?.abort();
      dropEntity();
    },
    [],
  );

  const search = (query: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ status: 'loading', query });
    searchWantedList(query, { signal: controller.signal })
      .then((results) => {
        if (!controller.signal.aborted) setState({ status: 'done', query, results });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ status: 'error', query, error });
      });
  };

  const clear = () => {
    request.current?.abort();
    setState({ status: 'idle' });
  };

  return { state, search, clear };
}
