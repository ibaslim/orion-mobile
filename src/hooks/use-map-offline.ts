import { NetworkManager } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';

import { STREET_STYLES } from '@/constants/map';
import { useAppInFront } from '@/hooks/use-app-in-front';
import { wait } from '@/lib/wait';

const CHECK_MS = 5_000;
const TIMEOUT_MS = 8_000;
/** At least this long between two reloads of the map, for a connection that comes and goes. */
const RELOAD_GAP_MS = 15_000;

/** Whether the map has failed to load something since its server last answered. */
let failed = false;
const listeners = new Set<() => void>();
const reachableListeners = new Set<() => void>();
let toldAt = 0;

/** The map couldn't load something for lack of a connection. */
export function reportMapOffline() {
  failed = true;
  listeners.forEach((listener) => listener());
}

/** Calls back when the map can load again what it failed to. Returns how to stop. */
export function onMapReachable(listener: () => void): () => void {
  reachableListeners.add(listener);
  return () => void reachableListeners.delete(listener);
}

/**
 * Android: the map asks for tiles whatever the phone says of its network. Left to itself it asks for none
 * without one, so no failure would tell us that it has gaps.
 */
const keepAsking = () => NetworkManager.setConnected(true);

/** Whether the map's server answers. What it answers doesn't matter. */
async function reachable(signal: AbortSignal): Promise<boolean> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  signal.addEventListener('abort', stop);
  try {
    await fetch(STREET_STYLES.light, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

/** After a failure, asks the map's server until it answers. Returns how to stop. */
function watch(onChange: (offline: boolean) => void): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let checking = false;
  const check = async () => {
    // A lost connection fails many tiles at once.
    if (checking) return;
    checking = true;
    while (!signal.aborted) {
      const online = await reachable(signal);
      if (signal.aborted) return;
      onChange(!online);
      if (online) {
        await wait(Math.max(0, toldAt + RELOAD_GAP_MS - Date.now()), signal).catch(() => undefined);
        if (signal.aborted) return;
        failed = false;
        toldAt = Date.now();
        reachableListeners.forEach((listener) => listener());
        break;
      }
      await wait(CHECK_MS, signal).catch(() => undefined);
    }
    checking = false;
  };
  const listener = () => void check();
  listeners.add(listener);
  keepAsking();
  if (failed) listener();
  return () => {
    listeners.delete(listener);
    controller.abort();
  };
}

/**
 * Whether the map is missing parts because its server can't be reached. It starts from the map's own
 * failures rather than the phone's network state, which says "connected" when only the DNS is failing.
 */
export function useMapOffline(): boolean {
  const inFront = useAppInFront();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (inFront) return watch(setOffline);
  }, [inFront]);
  return offline;
}
