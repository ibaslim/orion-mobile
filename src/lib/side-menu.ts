/**
 * The side menu's state: whether it is open, and which of its sections are unfolded. One menu, drawn over
 * the tabs, serves them all, so any of them opens it from here. In memory only: a fresh start of the app
 * goes back to the defaults.
 */
import { useSyncExternalStore } from 'react';

import { MENU_CARDS } from '@/constants/menu';

let open = false;
let unfolded: readonly string[] = MENU_CARDS.flat()
  .filter((section) => section.startsOpen)
  .map((section) => section.title);
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function setOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  emit();
}

export const openSideMenu = () => setOpen(true);
export const closeSideMenu = () => setOpen(false);

/** Folds a section, or unfolds it. */
export function toggleMenuSection(title: string): void {
  unfolded = unfolded.includes(title) ? unfolded.filter((other) => other !== title) : [...unfolded, title];
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const isOpen = () => open;
const getUnfolded = () => unfolded;

export function useSideMenuOpen(): boolean {
  return useSyncExternalStore(subscribe, isOpen, isOpen);
}

/** The titles of the unfolded sections. */
export function useUnfoldedSections(): readonly string[] {
  return useSyncExternalStore(subscribe, getUnfolded, getUnfolded);
}
