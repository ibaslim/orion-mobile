/**
 * HTTP client for the Orion API. Every service should go through `api` so that auth, token
 * refresh and error handling work the same everywhere.
 */
import { ApiError } from '@/services/api/errors';
import { FormBody, httpRequest, httpStream } from '@/services/api/http';
import { clearSession, getAccessToken, refreshSession } from '@/services/api/session';
import type { AuthMode, HttpMethod, RequestOptions } from '@/types/api';

async function request<T>(method: HttpMethod, path: string, body?: unknown, options: RequestOptions = {}) {
  const { auth = 'session', ...rest } = options;
  return authorized(auth, (token) => httpRequest<T>(method, path, body, { ...rest, token }));
}

/** Sends with the right token and, on a 401, refreshes the session's once and sends again. */
async function authorized<T>(auth: AuthMode, send: (token: string | null) => Promise<T>): Promise<T> {
  if (auth !== 'session') return send(resolveToken(auth));

  try {
    return await send(getAccessToken());
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !getAccessToken()) throw error;

    // Refresh once and replay. A refresh that fails for a transient reason surfaces the
    // original 401 and keeps the session; only a rejected refresh (null) ends it.
    let fresh: string | null;
    try {
      fresh = await refreshSession();
    } catch {
      throw error;
    }
    if (!fresh) throw error;

    try {
      return await send(fresh);
    } catch (retryError) {
      // Still rejected with a brand-new token: the session is no good.
      if (retryError instanceof ApiError && retryError.status === 401) await clearSession('expired');
      throw retryError;
    }
  }
}

function resolveToken(auth: Exclude<AuthMode, 'session'>): string | null {
  return auth === 'none' ? null : auth.bearer;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
  /** POST as application/x-www-form-urlencoded (used by the OAuth2 login endpoint). */
  postForm: <T>(path: string, fields: Record<string, string>, options?: RequestOptions) =>
    request<T>('POST', path, new FormBody(fields), options),
  /** POST answered line by line (newline-delimited JSON), for a list too long to wait for whole. */
  postStream: (path: string, body: unknown, onLine: (line: string) => void, options: RequestOptions = {}) => {
    const { auth = 'session', ...rest } = options;
    return authorized(auth, (token) => httpStream('POST', path, body, onLine, { ...rest, token }));
  },
};
