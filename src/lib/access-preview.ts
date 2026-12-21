/**
 * Access preview, for development builds only: the app draws its menus, locks and notices as another
 * user type would see them (`useAccessUser` returns the preset's user). Nothing changes on the server,
 * which still answers as the real account. Kept in memory, so a reload or sign-out ends it. In a
 * release build `__DEV__` is false: nothing can be set and nothing is ever returned.
 */
import { useSyncExternalStore } from 'react';

import type { AccessPreset } from '@/constants/access-presets';
import { subscribeSession } from '@/services/api';

let current: AccessPreset | null = null;
const listeners = new Set<() => void>();
let stopWatchingSession: (() => void) | null = null;

function emit(): void {
  listeners.forEach((listener) => listener());
}

/** Starts previewing a user type, or stops with `null`. Does nothing outside development builds. */
export function setAccessPreview(preset: AccessPreset | null): void {
  if (!__DEV__) return;
  current = preset;
  // A preview never outlives the session it was started in.
  stopWatchingSession ??= subscribeSession((state) => {
    if (state.status === 'signed_in' || !current) return;
    current = null;
    emit();
  });
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): AccessPreset | null {
  return __DEV__ ? current : null;
}

/** The user type being previewed, or null. Always null in a release build. */
export function useAccessPreview(): AccessPreset | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
