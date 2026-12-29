/**
 * The panels that stay built while closed, drawn by `PanelHost` over the signed-in area instead of in the
 * screen that owns them: there they would sit under the tab dock. Each has a place of its own, so a change
 * in one draws only that one.
 */
import type { ReactNode } from 'react';

type Panel = { node: ReactNode; open: boolean };

const panels = new Map<string, Panel>();
let ids: readonly string[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

/** Adds a panel, or gives it new content. */
export function setPanel(id: string, node: ReactNode, open: boolean): void {
  if (!panels.has(id)) ids = [...ids, id];
  panels.set(id, { node, open });
  emit();
}

export function removePanel(id: string): void {
  if (!panels.delete(id)) return;
  ids = ids.filter((other) => other !== id);
  emit();
}

export function subscribePanels(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getPanelIds = () => ids;
export const getPanel = (id: string) => panels.get(id)?.node;
export const isPanelOpen = () => [...panels.values()].some(({ open }) => open);
