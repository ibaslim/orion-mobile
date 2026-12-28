import { useCallback, useSyncExternalStore } from 'react';

import { getBranding, subscribeBranding } from '@/lib/branding';

/** The tenant's name and logos: of the server in use, unless another is named. */
export function useBranding(serverUrl?: string) {
  const get = useCallback(() => getBranding(serverUrl), [serverUrl]);
  return useSyncExternalStore(subscribeBranding, get, get);
}
