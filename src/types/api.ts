export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Readonly<Record<string, QueryValue | readonly QueryValue[]>>;

/**
 * How a request authenticates.
 * - `'session'` (default): the current access token; on 401 the client refreshes once and retries.
 * - `'none'`: no Authorization header (login, signup, password recovery).
 * - `{ bearer }`: this exact token, with no refresh on 401 (2FA temp token, refresh, logout).
 */
export type AuthMode = 'session' | 'none' | { readonly bearer: string };

export interface RequestOptions {
  query?: QueryParams;
  headers?: Readonly<Record<string, string>>;
  auth?: AuthMode;
  /** Another origin than the current server. Only with `auth: 'none'`: a token must never go to it. */
  baseUrl?: string;
  /** Overrides the default from `EXPO_PUBLIC_API_TIMEOUT_MS`. */
  timeoutMs?: number;
  /** Cancels the request, e.g. when a screen unmounts or a newer search starts. */
  signal?: AbortSignal;
  /**
   * Extra attempts after a transient failure (network, timeout, 429, 502/503).
   * Defaults to 2 for GET and 0 otherwise, because a POST may have reached the server.
   */
  retries?: number;
}
