/**
 * Which groups of the filters' side sheet the user folded or unfolded, by title, as the side menu keeps its
 * sections. In memory only: a fresh start of the app goes back to each group's own default.
 */
import { useSyncExternalStore } from 'react';

const chosen = new Map<string, boolean>();
const listeners = new Set<() => void>();

export function setFilterGroupOpen(title: string, open: boolean): void {
  chosen.set(title, open);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFilterGroupOpen(title: string, startsOpen: boolean): boolean {
  const get = () => chosen.get(title) ?? startsOpen;
  return useSyncExternalStore(subscribe, get, get);
}
