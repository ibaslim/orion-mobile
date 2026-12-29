import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';

import { getPanel, getPanelIds, isPanelOpen, removePanel, setPanel, subscribePanels } from '@/lib/panel-host';

function PanelSlot({ id }: { id: string }) {
  const get = () => getPanel(id);
  return useSyncExternalStore(subscribePanels, get, get);
}

/** Draws the panels kept built (`HostedPanel`) over its children, which screen readers skip while one is open. */
export function PanelHost({ children }: { children: ReactNode }) {
  const ids = useSyncExternalStore(subscribePanels, getPanelIds, getPanelIds);
  const covered = useSyncExternalStore(subscribePanels, isPanelOpen, isPanelOpen);
  return (
    <View className="flex-1">
      {/* `collapsable={false}`, as in MenuBackdrop: hiding it must not rebuild the whole screen. */}
      <View
        collapsable={false}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        className="flex-1">
        {children}
      </View>
      {ids.map((id) => (
        <PanelSlot key={id} id={id} />
      ))}
    </View>
  );
}

/**
 * Draws its children in the `PanelHost` rather than here. While the panel is closed they are left as they
 * were: a screen that changes behind it (typing in its search bar) must not draw the hidden panel again.
 */
export function HostedPanel({ open, children }: { open: boolean; children: ReactNode }) {
  const id = useId();
  const state = useRef<'new' | 'open' | 'closed'>('new');
  useLayoutEffect(() => {
    if (!open && state.current === 'closed') return;
    state.current = open ? 'open' : 'closed';
    setPanel(id, children, open);
  }, [children, id, open]);
  // Not in the layout effect: those are undone when a tab is only hidden, and the panel would be built again.
  useEffect(() => () => removePanel(id), [id]);
  return null;
}
