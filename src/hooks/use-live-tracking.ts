import { useEffect, useState } from 'react';

import { useAppInFront } from '@/hooks/use-app-in-front';
import { wait } from '@/lib/wait';
import { isApiError } from '@/services/api';
import { fetchLive, fetchLiveDetails } from '@/services/live-tracking';
import { keepTimes, type Area, type LiveItem, type LiveKind } from '@/utils/live-tracking';

/** As on the web: asked again this long after each answer. */
const REFRESH_MS = 8_000;
/** Thousands at once are megabytes each time (all planes 5, all ships 2), so they are asked for less often. */
const WIDE_REFRESH_MS = 30_000;
const WIDE_COUNT = 1_500;
const PENDING_MS = 3_000;

const NONE: readonly LiveItem[] = [];

export type LiveState = {
  items: readonly LiveItem[];
  /**
   * `stale`: the feed has a problem and these are the last known ones. `error`: nothing could be loaded.
   * Both keep trying. `denied`: the server refuses this user, so it stops.
   */
  status: 'loading' | 'live' | 'stale' | 'error' | 'denied';
};

const LOADING: LiveState = { items: NONE, status: 'loading' };

/**
 * The planes or ships in the area, kept up to date while `enabled` and the app is in front.
 * Ships must always be asked for worldwide: the server starts its ship feed again for each new area, and
 * until it is back it sends none.
 */
export function useLiveTracking(kind: LiveKind, enabled: boolean, area: Area | null): LiveState {
  const inFront = useAppInFront();
  const [state, setState] = useState(LOADING);
  const active = enabled && inFront;

  useEffect(() => {
    if (!active || !area) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      let first = true;
      while (!signal.aborted) {
        let next = REFRESH_MS;
        try {
          const { items, feedDown, retryAfter } = await fetchLive(kind, area, signal);
          if (signal.aborted) return;
          if (items) {
            // The ship feed drops out now and then: in the same area the last ones stay, as on the web.
            const lost = kind === 'ships' ? items.length === 0 && (feedDown || !first) : items.length === 0 && feedDown;
            setState((last) => {
              if (lost && last.items.length) return { items: last.items, status: 'stale' };
              return { items: keepTimes(last.items, items), status: lost && feedDown ? 'error' : 'live' };
            });
            first = false;
            if (items.length > WIDE_COUNT) next = WIDE_REFRESH_MS;
          } else {
            if (feedDown) setState((last) => ({ ...last, status: last.items.length ? 'stale' : 'error' }));
            next = PENDING_MS;
          }
          next = Math.max(next, (retryAfter ?? 0) * 1000);
        } catch (error) {
          if (signal.aborted) return;
          const denied =
            isApiError(error) &&
            ['FORBIDDEN', 'ACCESS_BLOCKED', 'SUBSCRIPTION_REQUIRED', 'SUBSCRIPTION_EXPIRED', 'UNAUTHORIZED'].includes(error.code);
          setState((last) =>
            denied ? { items: NONE, status: 'denied' } : { ...last, status: last.items.length ? 'stale' : 'error' },
          );
          if (denied) return;
        }
        await wait(next, signal).catch(() => undefined);
      }
    })();
    return () => controller.abort();
  }, [active, area, kind]);

  // Switched on again, it starts afresh: by then the last ones are old.
  useEffect(() => {
    if (enabled) return () => setState(LOADING);
  }, [enabled]);

  return enabled ? state : LOADING;
}

type Details = { key: string; raw: Readonly<Record<string, unknown>> | null };

/** More about the selected plane or ship. `raw` is `null` when there is nothing more to show. */
export function useLiveDetails(kind: LiveKind | undefined, id: string | undefined) {
  const [loaded, setLoaded] = useState<Details | null>(null);
  const key = `${kind}:${id}`;
  useEffect(() => {
    if (!kind || !id) return;
    const controller = new AbortController();
    fetchLiveDetails(kind, id, controller.signal)
      // What the list says is shown anyway.
      .catch(() => null)
      .then((raw) => {
        if (!controller.signal.aborted) setLoaded({ key: `${kind}:${id}`, raw });
      });
    return () => controller.abort();
  }, [id, kind]);
  const current = loaded?.key === key ? loaded : null;
  return { raw: current?.raw ?? null, loading: Boolean(id) && !current };
}

/** The time, every second while `ticking`: moves the planes and ships on between two answers. */
export function useNow(ticking: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return ticking ? now : 0;
}
