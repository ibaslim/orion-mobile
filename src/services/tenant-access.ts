/**
 * Keeps the session's tenant facts (permissions, tenant position, subscription) up to date from
 * `POST /api/get/tenant/node`. Loaded after sign-in, after each token refresh, and when the app
 * returns to the foreground if the last load is old. A failed load keeps what was known; only the
 * fields `readTenantNode` picks are stored, never the rest of the response.
 */
import { AppState } from 'react-native';

import { ENDPOINTS } from '@/constants/endpoints';
import { api, getAccessToken, getSessionState, isApiError, subscribeSession, updateSession } from '@/services/api';
import { readTenantNode } from '@/utils/tenant-node';

/** A new token this soon after a load (sign-in, then the launch refresh) doesn't load again. */
const MIN_RELOAD_MS = 60_000;
/** Coming back to the app reloads once the data is this old. */
const FOREGROUND_RELOAD_MS = 5 * 60_000;

let loadedToken: string | null = null;
let loadedAt = 0;
let inFlight: Promise<void> | null = null;

function signedInUsername(): string | null {
  const state = getSessionState();
  return state.status === 'signed_in' ? state.session.username : null;
}

function load(): Promise<void> {
  inFlight ??= doLoad().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doLoad(): Promise<void> {
  const username = signedInUsername();
  if (!username) return;
  try {
    const facts = readTenantNode(await api.post<unknown>(ENDPOINTS.tenantNode, {}));
    // Signed out, or someone else signed in, while it loaded.
    if (signedInUsername() !== username) return;
    loadedAt = Date.now();
    await updateSession({
      permissions: facts.permissions,
      tenant: facts.tenant,
      tenantName: facts.tenantName,
      ...(facts.twoFactorEnabled === undefined ? {} : { twoFactorEnabled: facts.twoFactorEnabled }),
    });
    if (__DEV__) console.log(`[access] tenant data loaded, tenant ${facts.tenant ? 'known' : 'unknown'}`);
  } catch (error) {
    // Keep what was known. The status says whether the server takes the app's token for this call.
    if (__DEV__) console.log(`[access] tenant data not loaded: ${isApiError(error) ? (error.status ?? error.code) : 'error'}`);
  }
}

/** Starts following the session. Call once, before the session is restored. */
export function watchTenantAccess(): () => void {
  const unsubscribe = subscribeSession((state) => {
    if (state.status !== 'signed_in') {
      loadedToken = null;
      loadedAt = 0;
      return;
    }
    const token = getAccessToken();
    if (!token || token === loadedToken) return;
    loadedToken = token;
    if (Date.now() - loadedAt >= MIN_RELOAD_MS) void load();
  });
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active' && signedInUsername() && Date.now() - loadedAt >= FOREGROUND_RELOAD_MS) void load();
  });
  return () => {
    unsubscribe();
    appState.remove();
  };
}
