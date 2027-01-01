/**
 * Session token store.
 *
 * Auth model (spec §3):
 * - Login returns a JWT access token that lives 30 minutes. There is no separate refresh token:
 *   POST /api/token/refresh exchanges the current token for a new one.
 * - The token is renewed `TOKEN_REFRESH_MARGIN_MS` before it expires, re-checked when the app
 *   returns to the foreground (JS timers don't run while it's suspended), and refreshed once by
 *   the client when a request gets a 401.
 * - Only a 401/403 from the server ends the session. Being offline or a 5xx never does, so a flaky
 *   connection can't sign the user out.
 * - Screens follow the session with `subscribeSession` / `useSession`.
 *
 * Refresh and logout go through `httpRequest` directly, not the `api` client, so a 401 there can't
 * trigger another refresh.
 */
import { AppState, type NativeEventSubscription } from 'react-native';

import {
  LOGOUT_TIMEOUT_MS,
  TOKEN_FALLBACK_REFRESH_MS,
  TOKEN_MIN_REFRESH_DELAY_MS,
  TOKEN_REFRESH_MARGIN_MS,
  TOKEN_RETRY_REFRESH_MS,
} from '@/constants/api';
import { ENDPOINTS } from '@/constants/endpoints';
import { BLOCKED_ROLES } from '@/constants/roles';
import { SECURE_STORAGE_KEYS } from '@/constants/storage-keys';
import { lowerCurtain, raiseCurtain } from '@/lib/curtain';
import { readSecret, removeSecret, writeSecret } from '@/lib/secure-storage';
import { ApiError, fallbackMessage } from '@/services/api/errors';
import { httpRequest } from '@/services/api/http';
import type { Session, SessionDto, SessionState, TokenGrant, TokenResponseDto } from '@/types/auth';
import { readTokenExpiry } from '@/utils/jwt';

type Listener = (state: SessionState) => void;

let state: SessionState = { status: 'loading' };
let accessToken: string | null = null;
const listeners = new Set<Listener>();

let refreshInFlight: Promise<string | null> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let refreshDueAt: number | null = null;
let appStateSubscription: NativeEventSubscription | null = null;
let restorePromise: Promise<void> | null = null;
/** Bumped on every sign-in/out so late results from an old session are dropped. */
let generation = 0;

// ------------------------------------------------------------------ state

export function getAccessToken(): string | null {
  return accessToken;
}

export function getSessionState(): SessionState {
  return state;
}

export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setState(next: SessionState): void {
  state = next;
  listeners.forEach((listener) => listener(next));
}

// ------------------------------------------------------------------ token responses

export function mapSession(dto: SessionDto): Session {
  return {
    role: dto.role,
    username: dto.username,
    status: dto.status,
    hasOnboarding: dto.hasOnboarding,
    hasSubscription: dto.subscription,
    verifiedAt: dto.verificationDate,
    licenses: Array.isArray(dto.licenses) ? dto.licenses : [],
  };
}

/** Decodes a `{ access_token, session }` body. Throws a `PARSE` `ApiError` if it isn't one. */
export function parseTokenResponse(body: unknown, method: string, path: string): TokenGrant {
  const dto = body as Partial<TokenResponseDto> | null;
  if (!dto || typeof dto.access_token !== 'string' || !dto.session || typeof dto.session.role !== 'string') {
    throw new ApiError({ kind: 'parse', code: 'PARSE', message: fallbackMessage('PARSE'), method, url: path, body });
  }
  return {
    accessToken: dto.access_token,
    session: mapSession(dto.session),
    passwordResetToken: dto.session.password_reset_required ? dto.session.password_reset_token : null,
  };
}

export function isBlockedRole(session: Session): boolean {
  return BLOCKED_ROLES.includes(session.role);
}

// ------------------------------------------------------------------ lifecycle

/** Restores a stored session at launch. Safe to call more than once. */
export function restoreSession(): Promise<void> {
  restorePromise ??= doRestore();
  return restorePromise;
}

async function doRestore(): Promise<void> {
  watchAppState();

  let token: string | null = null;
  let cached: Session | null = null;
  try {
    const [storedToken, rawSession] = await Promise.all([
      readSecret(SECURE_STORAGE_KEYS.accessToken),
      readSecret(SECURE_STORAGE_KEYS.session),
    ]);
    token = storedToken;
    cached = rawSession ? (JSON.parse(rawSession) as Session) : null;
  } catch {
    // Unreadable keychain entry or corrupt JSON: start clean.
    await clearStoredSession();
    token = null;
  }

  if (!token) {
    setState({ status: 'signed_out' });
    return;
  }

  accessToken = token;
  // Open immediately with the cached session; the refresh below confirms it.
  if (cached) setState({ status: 'signed_in', session: cached });

  const fresh = await refreshSession().catch(() => null);
  if (!fresh && state.status === 'loading') {
    // Offline with no cached session: nothing to show. The token stays stored for next launch.
    accessToken = null;
    setState({ status: 'signed_out' });
  }
}

/** Signs in with a token grant. Callers check blocked roles and forced resets first. */
export async function startSession(grant: TokenGrant): Promise<void> {
  generation++;
  // The screen is covered while the token is stored, and the signed-in area is then built out of sight.
  try {
    await Promise.all([storeGrant(grant), raiseCurtain()]);
  } catch (error) {
    lowerCurtain();
    throw error;
  }
  setState({ status: 'signed_in', session: grant.session });
}

async function storeGrant(grant: TokenGrant): Promise<void> {
  accessToken = grant.accessToken;
  scheduleRefresh(grant.accessToken);
  await Promise.all([
    writeSecret(SECURE_STORAGE_KEYS.accessToken, grant.accessToken),
    writeSecret(SECURE_STORAGE_KEYS.session, JSON.stringify(grant.session)),
  ]);
}

/**
 * Changes what the app knows about the signed-in account outside a token response, e.g. after 2FA
 * is turned on. Does nothing when signed out.
 */
export async function updateSession(patch: Partial<Session>): Promise<void> {
  if (state.status !== 'signed_in') return;
  const session = { ...state.session, ...patch };
  setState({ status: 'signed_in', session });
  await writeSecret(SECURE_STORAGE_KEYS.session, JSON.stringify(session)).catch(() => undefined);
}

/** Ends the session locally. `logout` in services/auth also tells the server. */
export async function clearSession(reason: 'logout' | 'expired' = 'expired'): Promise<void> {
  if (state.status === 'signed_out' && !accessToken) return;
  generation++;
  accessToken = null;
  refreshInFlight = null;
  clearRefreshTimer();
  refreshDueAt = null;
  setState({ status: 'signed_out', reason });
  await clearStoredSession();
}

async function clearStoredSession(): Promise<void> {
  await Promise.all([
    removeSecret(SECURE_STORAGE_KEYS.accessToken),
    removeSecret(SECURE_STORAGE_KEYS.session),
  ]).catch(() => undefined);
}

/** Best-effort server logout for a token that is already cleared locally. */
export async function revokeToken(token: string): Promise<void> {
  await httpRequest<void>('POST', ENDPOINTS.auth.logout, undefined, { token, timeoutMs: LOGOUT_TIMEOUT_MS }).catch(
    () => undefined,
  );
}

// ------------------------------------------------------------------ refresh

/**
 * Renews the access token. Concurrent callers share one request.
 * Resolves the new token, or `null` when there is no session or the server rejected it (the
 * session is then cleared). Rejects on transient failures, leaving the session in place.
 */
export function refreshSession(): Promise<string | null> {
  refreshInFlight ??= doRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function doRefresh(): Promise<string | null> {
  const token = accessToken;
  if (!token) return null;
  const startedIn = generation;

  try {
    const body = await httpRequest<unknown>('POST', ENDPOINTS.auth.refresh, undefined, { token });
    const parsed = parseTokenResponse(body, 'POST', ENDPOINTS.auth.refresh);
    if (startedIn !== generation) return null;
    if (isBlockedRole(parsed.session)) {
      await clearSession('expired');
      return null;
    }
    // The refresh payload has no 2FA status or tenant data: keep what the app already knew.
    const known: Partial<Session> =
      state.status === 'signed_in'
        ? {
            twoFactorEnabled: state.session.twoFactorEnabled,
            permissions: state.session.permissions,
            tenant: state.session.tenant,
            tenantName: state.session.tenantName,
          }
        : {};
    const grant = { ...parsed, session: { ...parsed.session, ...known } };
    await storeGrant(grant);
    setState({ status: 'signed_in', session: grant.session });
    return grant.accessToken;
  } catch (error) {
    if (startedIn !== generation) return null;
    if (isRejection(error)) {
      await clearSession('expired');
      return null;
    }
    scheduleRefreshIn(TOKEN_RETRY_REFRESH_MS);
    throw error;
  }
}

/** The server said the token is no good, as opposed to being unreachable. */
function isRejection(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403 || error.code === 'PARSE');
}

function scheduleRefresh(token: string): void {
  const exp = readTokenExpiry(token);
  const delay = exp ? exp * 1000 - Date.now() - TOKEN_REFRESH_MARGIN_MS : TOKEN_FALLBACK_REFRESH_MS;
  scheduleRefreshIn(Math.max(delay, TOKEN_MIN_REFRESH_DELAY_MS));
}

function scheduleRefreshIn(delayMs: number): void {
  clearRefreshTimer();
  refreshDueAt = Date.now() + delayMs;
  if (AppState.currentState !== 'active') return; // armed again on foreground
  refreshTimer = setTimeout(() => void refreshSession().catch(() => undefined), delayMs);
}

function clearRefreshTimer(): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = null;
}

function watchAppState(): void {
  if (appStateSubscription) return;
  appStateSubscription = AppState.addEventListener('change', (next) => {
    if (next !== 'active') {
      clearRefreshTimer();
      return;
    }
    if (!accessToken || refreshDueAt === null) return;
    const remaining = refreshDueAt - Date.now();
    if (remaining <= 0) void refreshSession().catch(() => undefined);
    else scheduleRefreshIn(remaining);
  });
}
