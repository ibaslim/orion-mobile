import { useRef, useState } from 'react';

import type { SearchSectionKey } from '@/types/search';

/** Fetches a section's next page, one request at a time: a list asks several times as it nears its end. */
export function useLoadMore(loadMore: (key: SearchSectionKey) => Promise<void>) {
  const fetching = useRef(false);
  /** The next page failed: the footer offers "Try again" instead of fetching on its own again. */
  const [moreFailed, setMoreFailed] = useState(false);
  const showMore = async (key: SearchSectionKey) => {
    if (fetching.current) return;
    fetching.current = true;
    setMoreFailed(false);
    try {
      await loadMore(key);
    } catch {
      setMoreFailed(true);
    } finally {
      fetching.current = false;
    }
  };
  return { moreFailed, showMore };
}
