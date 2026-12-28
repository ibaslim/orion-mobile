/**
 * Low-level transport: one `fetch` with a timeout, cancellation, typed errors
 * and retries for transient failures. It knows nothing about sessions; use
 * `api` from '@/services/api' in services. Only the session module calls this
 * directly, so token refresh can't loop through the client's 401 handling.
 */
import { env } from '@/config/env';
import {
  DEFAULT_GET_RETRIES,
  RETRY_AFTER_MAX_SECONDS,
  RETRY_BACKOFF_BASE_MS,
  RETRY_BACKOFF_MAX_MS,
} from '@/constants/api';
import { getServerUrl } from '@/lib/tenant-domain';
import { ApiError, codeForResponse, fallbackMessage, parseErrorBody } from '@/services/api/errors';
import type { HttpMethod, QueryParams, RequestOptions } from '@/types/api';

/** A body sent as `application/x-www-form-urlencoded` (FastAPI `OAuth2PasswordRequestForm`). */
export class FormBody {
  constructor(readonly fields: Readonly<Record<string, string>>) {}
}

export interface HttpOptions extends Omit<RequestOptions, 'auth'> {
  /** Sent as `Authorization: Bearer <token>`. */
  token?: string | null;
}

export async function httpRequest<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: HttpOptions = {},
): Promise<T> {
  const url = buildUrl(options.baseUrl ?? getServerUrl(), path, options.query);
  const maxRetries = options.retries ?? (method === 'GET' ? DEFAULT_GET_RETRIES : 0);

  for (let attempt = 0; ; attempt++) {
    try {
      return await send<T>(method, url, body, options);
    } catch (error) {
      if (!(error instanceof ApiError) || !error.isRetryable || attempt >= maxRetries) throw error;
      await sleep(retryDelayMs(attempt, error.retryAfterSeconds), options.signal, method, url);
    }
  }
}

async function send<T>(method: HttpMethod, url: string, body: unknown, options: HttpOptions): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let payload: string | undefined;
  if (body instanceof FormBody) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    payload = new URLSearchParams(body.fields).toString();
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const { signal, didTimeOut, dispose } = linkAbort(options.signal, options.timeoutMs ?? env.apiTimeoutMs);
  const startedAt = Date.now();

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body: payload, signal });
  } catch (cause) {
    dispose();
    const kind = didTimeOut() ? 'timeout' : options.signal?.aborted ? 'aborted' : 'network';
    const code = kind === 'timeout' ? 'TIMEOUT' : kind === 'aborted' ? 'ABORTED' : 'NETWORK';
    logRequest(method, url, kind, startedAt);
    throw new ApiError({ kind, code, message: fallbackMessage(code), method, url, cause });
  }

  let data: unknown;
  try {
    data = await readBody(response);
  } catch (cause) {
    throw new ApiError({
      kind: 'parse',
      code: 'PARSE',
      message: fallbackMessage('PARSE'),
      method,
      url,
      status: response.status,
      cause,
    });
  } finally {
    dispose();
    logRequest(method, url, response.status, startedAt);
  }

  if (!response.ok) {
    const code = codeForResponse(response.status, data, response.headers.get('X-Subscription-Error'));
    const { message, fieldErrors } = parseErrorBody(data);
    throw new ApiError({
      kind: 'http',
      code,
      message: message || fallbackMessage(code),
      method,
      url,
      status: response.status,
      fieldErrors,
      body: data,
      retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
    });
  }

  return data as T;
}

function buildUrl(origin: string, path: string, query?: QueryParams): string {
  const base = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return base;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item !== undefined && item !== null) params.append(key, String(item));
    }
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const text = await response.text();
  if (!text) return undefined;

  const contentType = response.headers.get('Content-Type') ?? '';
  if (contentType.includes('json')) return JSON.parse(text);
  // Error pages from proxies are HTML or plain text; keep them for diagnostics.
  return text;
}

/**
 * Combines the caller's signal with a timeout. `AbortSignal.any` and
 * `AbortSignal.timeout` aren't available on every React Native engine, so this
 * is done by hand.
 */
function linkAbort(external: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (external?.aborted) controller.abort();
  else external?.addEventListener('abort', onExternalAbort);

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    dispose: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function retryDelayMs(attempt: number, retryAfterSeconds?: number): number {
  if (retryAfterSeconds !== undefined) return Math.min(retryAfterSeconds, RETRY_AFTER_MAX_SECONDS) * 1000;
  const exponential = Math.min(RETRY_BACKOFF_BASE_MS * 2 ** attempt, RETRY_BACKOFF_MAX_MS);
  // Full jitter keeps many clients from retrying in lockstep.
  return Math.random() * exponential;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, (date - Date.now()) / 1000);
}

function sleep(ms: number, signal: AbortSignal | undefined, method: string, url: string): Promise<void> {
  const aborted = () =>
    new ApiError({ kind: 'aborted', code: 'ABORTED', message: fallbackMessage('ABORTED'), method, url });

  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(aborted());
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(aborted());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function logRequest(method: string, url: string, outcome: number | string, startedAt: number): void {
  if (!__DEV__) return;
  // Query strings can carry search terms; log the path only.
  console.log(`[http] ${method} ${url.split('?')[0]} → ${outcome} (${Date.now() - startedAt}ms)`);
}
