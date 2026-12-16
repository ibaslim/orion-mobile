import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, type FlatList, type FlatListProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { SearchResult } from '@/utils/search-results';

/** Cards added (or dropped) at a time as the list scrolls. */
const REVEAL_STEP = 40;
/**
 * The most cards the list holds at once. Scrolling down past it drops cards from the top, and
 * scrolling back up brings them back (from memory) and drops cards from the bottom, so scrolling
 * deep into thousands of results stays as light as the first screens.
 */
const MAX_WINDOW = 120;

type ResultWindowOptions = {
  /** Names the list shown. A new key (another search, tab or filter) starts again at the top. */
  listKey: string;
  /** Every card loaded so far. */
  stored: SearchResult[];
  /** The server has more pages. */
  hasMore: boolean;
  /** A page is being fetched, or the list is being replaced: don't ask for another. */
  busy: boolean;
  /** The last page failed: nothing is fetched on its own until `loadNext({ retry: true })`. */
  failed: boolean;
  /** Fetches the server's next page. */
  onFetch: () => void;
};

/**
 * A list over thousands of stored cards, holding only a sliding window of them. Spread `listProps`
 * on the `FlatList` and pass it `rows`. As the list nears its end it draws more of what is stored,
 * and only then asks the server for the next page.
 */
export function useResultWindow({ listKey, stored, hasMore, busy, failed, onFetch }: ResultWindowOptions) {
  const { height: screenHeight } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const list = useRef<FlatList<SearchResult>>(null);
  // The back-to-top button shows once the list is about two screens down.
  const [scrolledDown, setScrolledDown] = useState(false);

  // The slice of stored cards in the list: [start, end).
  const [range, setRange] = useState({ key: listKey, start: 0, end: REVEAL_STEP });
  if (range.key !== listKey) setRange({ key: listKey, start: 0, end: REVEAL_STEP });
  const current = range.key === listKey ? range : { start: 0, end: REVEAL_STEP };
  const end = Math.min(current.end, stored.length);
  const start = Math.min(current.start, Math.max(end - 1, 0));
  const rows = stored.slice(start, end);
  const moreStored = end < stored.length;

  /** Near the top while cards were dropped from it: bring them back, dropping the far end of the list. */
  const loadEarlier = () => {
    if (start === 0) return;
    const nextStart = Math.max(start - REVEAL_STEP, 0);
    setRange({ key: listKey, start: nextStart, end: Math.min(end, nextStart + MAX_WINDOW) });
  };

  /** Near the end of the list: draw more of what is stored, else fetch the server's next page. */
  const loadNext = ({ retry = false } = {}) => {
    if (failed && !retry) return;
    if (moreStored) {
      const nextEnd = Math.min(end + REVEAL_STEP, stored.length);
      setRange({ key: listKey, start: Math.max(start, nextEnd - MAX_WINDOW), end: nextEnd });
    } else if (hasMore && !busy) {
      onFetch();
    }
  };

  /**
   * Whether the bottom of the list is within a screen of view, worked out from the scroll itself.
   * The list's own onEndReached isn't enough: Android doesn't always send it while the list holds
   * its position, and it never comes again when a page arrives while you already sit at the end,
   * which left the skeletons up with no request behind them.
   */
  const scrollMetrics = useRef({ offset: 0, viewport: 0, content: 0 });
  const [nearEnd, setNearEnd] = useState(false);
  const measureEnd = () => {
    const { offset, viewport, content } = scrollMetrics.current;
    const near = viewport > 0 && content - offset - viewport < viewport;
    if (near !== nearEnd) setNearEnd(near);
  };

  // Near the end: keep adding cards, from memory or the server, whenever something changes (a page
  // arriving, a fetch finishing, a failure cleared), until the list is longer than the screen.
  // Next frame, so the cards just added are laid out (and measured) first.
  useEffect(() => {
    if (!nearEnd) return;
    const frame = requestAnimationFrame(() => loadNext());
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearEnd, stored.length, end, busy, hasMore, failed]);

  const scrollToTop = () => {
    // Cards dropped from the top come back first, so the top of the list is really the top.
    if (start > 0) {
      setRange({ key: listKey, start: 0, end: REVEAL_STEP });
      requestAnimationFrame(() => list.current?.scrollToOffset({ offset: 0, animated: false }));
    } else {
      list.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
    }
  };

  const listProps = {
    onContentSizeChange: (_, height) => {
      scrollMetrics.current.content = height;
      measureEnd();
    },
    onLayout: (event) => {
      scrollMetrics.current.viewport = event.nativeEvent.layout.height;
      measureEnd();
    },
    onScroll: (event) => {
      const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
      scrollMetrics.current = { offset: contentOffset.y, viewport: layoutMeasurement.height, content: contentSize.height };
      measureEnd();
      const down = contentOffset.y > screenHeight * 1.5;
      // Only crossing the line re-renders, not every scroll event.
      if (down !== scrolledDown) setScrolledDown(down);
    },
    scrollEventThrottle: 100,
    onStartReached: loadEarlier,
    onStartReachedThreshold: 1,
    // Cards added or dropped above the screen don't move what you're looking at.
    // On only once scrolled down (before any card is dropped), so new searches still open at the top.
    maintainVisibleContentPosition: scrolledDown || start > 0 ? { minIndexForVisible: 0 } : undefined,
    onEndReached: () => loadNext(),
    onEndReachedThreshold: 0.6,
    // Only cards near the screen are kept drawn.
    initialNumToRender: 6,
    maxToRenderPerBatch: 8,
    windowSize: 7,
    removeClippedSubviews: true,
  } satisfies Partial<FlatListProps<SearchResult>>;

  return { list, rows, shown: end, moreStored, scrolledDown, loadNext, scrollToTop, listProps };
}
