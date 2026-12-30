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
import { wait } from '@/lib/wait';
import { ApiError, codeForResponse, fallbackMessage, parseErrorBody } from '@/services/api/errors';
import type { HttpMethod, QueryParams, RequestOptions } from '@/types/api';

/** How long a stream is read before the app gets a turn. Much shorter slows a long download down. */
const STREAM_SLICE_MS = 100;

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

/**
 * Sends a request whose answer is a long list of lines (newline-delimited JSON), calling `onLine` with
 * each as it arrives. The timeout is for silence, not for the whole answer, which can take minutes.
 * Never retried: some lines may already have been read.
 */
export async function httpStream(
  method: HttpMethod,
  path: string,
  body: unknown,
  onLine: (line: string) => void,
  options: HttpOptions = {},
): Promise<void> {
  const url = buildUrl(options.baseUrl ?? getServerUrl(), path, options.query);
  const { signal, didTimeOut, restart, dispose } = linkAbort(options.signal, options.timeoutMs ?? env.apiTimeoutMs);
  const startedAt = Date.now();
  let outcome: number | string = 'network';
  try {
    const response = await fetch(url, { method, signal, ...requestInit(body, options) });
    outcome = response.status;
    if (!response.ok) throw httpError(response, await readBody(response), method, url);

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    let since = Date.now();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      restart();
      const lines = (rest + decoder.decode(value, { stream: true })).split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) {
        onLine(line);
        if (Date.now() - since < STREAM_SLICE_MS) continue;
        // What has already arrived is read without a break, which would hold up taps until it is all done.
        await wait(0);
        since = Date.now();
      }
    }
    if (rest) onLine(rest);
  } catch (cause) {
    throw cause instanceof ApiError ? cause : transportError(cause, didTimeOut(), options.signal, method, url);
  } finally {
    dispose();
    logRequest(method, url, outcome, startedAt);
  }
}

function requestInit(body: unknown, options: HttpOptions): { headers: Record<string, string>; body?: string } {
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

  return { headers, body: payload };
}

/** A request that got no answer: cancelled, timed out or offline. */
function transportError(cause: unknown, timedOut: boolean, signal: AbortSignal | undefined, method: string, url: string) {
  const kind = timedOut ? 'timeout' : signal?.aborted ? 'aborted' : 'network';
  const code = kind === 'timeout' ? 'TIMEOUT' : kind === 'aborted' ? 'ABORTED' : 'NETWORK';
  return new ApiError({ kind, code, message: fallbackMessage(code), method, url, cause });
}

/** A request the server refused or failed. */
function httpError(response: Response, data: unknown, method: string, url: string) {
  const code = codeForResponse(response.status, data, response.headers.get('X-Subscription-Error'));
  const { message, fieldErrors } = parseErrorBody(data);
  return new ApiError({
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

async function send<T>(method: HttpMethod, url: string, body: unknown, options: HttpOptions): Promise<T> {
  const { signal, didTimeOut, dispose } = linkAbort(options.signal, options.timeoutMs ?? env.apiTimeoutMs);
  const startedAt = Date.now();

  let response: Response;
  try {
    response = await fetch(url, { method, signal, ...requestInit(body, options) });
  } catch (cause) {
    dispose();
    const error = transportError(cause, didTimeOut(), options.signal, method, url);
    logRequest(method, url, error.kind, startedAt);
    throw error;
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

  if (!response.ok) throw httpError(response, data, method, url);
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

  const start = () =>
    setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
  let timer = start();

  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    /** Gives the request its full time again, e.g. when part of a long answer arrives. */
    restart: () => {
      clearTimeout(timer);
      timer = start();
    },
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
