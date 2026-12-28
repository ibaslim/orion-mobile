import { useFocusEffect } from 'expo-router';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { getServerUrl, getTenantDomain, subscribeTenantDomain } from '@/lib/tenant-domain';
import { syncBranding } from '@/services/branding';
import { pingServer } from '@/services/tenant-domain';

/** The company domain, and whether it is in use rather than Orion's own server. */
export function useTenantDomain() {
  return useSyncExternalStore(subscribeTenantDomain, getTenantDomain, getTenantDomain);
}

export type ServerStatus = 'checking' | 'online' | 'offline';

/** How long an answer is taken as still true. Shorter when offline, so the badge turns green soon after it's back. */
const ASK_AGAIN_MS = { online: 20_000, offline: 5_000 };

/** The server in use and whether it answers, asked again for as long as the screen is open and the app in front. */
export function useServer(): { url: string; status: ServerStatus } {
  const url = useSyncExternalStore(subscribeTenantDomain, getServerUrl, getServerUrl);
  const [answer, setAnswer] = useState<{ url: string; online: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let asking = false;
      const ask = async () => {
        if (asking) return;
        clearTimeout(timer);
        asking = true;
        const online = await pingServer(controller.signal);
        asking = false;
        if (controller.signal.aborted) return;
        // Opened offline, the app may still have the tenant's logos to fetch.
        if (online) void syncBranding();
        setAnswer((last) => (last?.url === url && last.online === online ? last : { url, online }));
        if (AppState.currentState === 'active') {
          timer = setTimeout(() => void ask(), online ? ASK_AGAIN_MS.online : ASK_AGAIN_MS.offline);
        }
      };
      void ask();
      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active') void ask();
        else clearTimeout(timer);
      });
      return () => {
        controller.abort();
        clearTimeout(timer);
        appState.remove();
      };
    }, [url]),
  );

  return { url, status: answer?.url !== url ? 'checking' : answer.online ? 'online' : 'offline' };
}
