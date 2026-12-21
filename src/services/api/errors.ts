/**
 * Every failure the HTTP client produces is an `ApiError`. Callers branch on
 * `kind` (what went wrong at the transport level) or `code` (what it means),
 * never on raw status numbers or message strings.
 */

export type ApiErrorKind =
  /** The server answered with a non-2xx status. */
  | 'http'
  /** No response: offline, DNS failure, TLS error, connection refused. */
  | 'network'
  /** The request exceeded its timeout. */
  | 'timeout'
  /** The caller cancelled the request. Usually not worth showing to the user. */
  | 'aborted'
  /** The server answered 2xx but the body was not what we expected. */
  | 'parse';

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  /** 402: the organisation's subscription isn't active. */
  | 'SUBSCRIPTION_REQUIRED'
  /** 402: the organisation's subscription has run out. */
  | 'SUBSCRIPTION_EXPIRED'
  /** 403 with `access_blocked`: the organisation's access is blocked; the body's `detail` says why. */
  | 'ACCESS_BLOCKED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'PARSE'
  | 'UNKNOWN';

export interface ApiErrorInit {
  kind: ApiErrorKind;
  code: ApiErrorCode;
  message: string;
  method: string;
  url: string;
  status?: number;
  /** Field-level messages from a FastAPI 422 body, keyed by field name. */
  fieldErrors?: Readonly<Record<string, string>>;
  /** The decoded response body, for diagnostics. */
  body?: unknown;
  /** Seconds the server asked us to wait (`Retry-After`). */
  retryAfterSeconds?: number;
  cause?: unknown;
}

export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly kind: ApiErrorKind;
  readonly code: ApiErrorCode;
  readonly method: string;
  readonly url: string;
  readonly status?: number;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly retryAfterSeconds?: number;

  constructor(init: ApiErrorInit) {
    super(init.message, { cause: init.cause });
    this.kind = init.kind;
    this.code = init.code;
    this.method = init.method;
    this.url = init.url;
    this.status = init.status;
    this.fieldErrors = init.fieldErrors;
    this.body = init.body;
    this.retryAfterSeconds = init.retryAfterSeconds;
  }

  /** Transient failures that are safe to retry for idempotent requests. */
  get isRetryable(): boolean {
    return (
      this.kind === 'network' ||
      this.kind === 'timeout' ||
      this.code === 'RATE_LIMITED' ||
      this.code === 'SERVICE_UNAVAILABLE' ||
      this.status === 502
    );
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function codeForStatus(status: number): ApiErrorCode {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 402:
      return 'SUBSCRIPTION_REQUIRED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 422:
      return 'VALIDATION';
    case 429:
      return 'RATE_LIMITED';
    case 502:
    case 503:
    case 504:
      return 'SERVICE_UNAVAILABLE';
    default:
      return status >= 500 ? 'SERVER_ERROR' : 'UNKNOWN';
  }
}

/**
 * The code for a failed response. The status alone decides, except where the web app reads more:
 * a 402 is an expired subscription when the `X-Subscription-Error` header says so, and a 403 whose
 * body has `access_blocked: true` is a blocked organisation rather than a missing right.
 */
export function codeForResponse(status: number, body: unknown, subscriptionError: string | null): ApiErrorCode {
  if (status === 402 && subscriptionError?.trim().toUpperCase() === 'SUBSCRIPTION_EXPIRED') {
    return 'SUBSCRIPTION_EXPIRED';
  }
  if (status === 403 && body && typeof body === 'object' && (body as Record<string, unknown>).access_blocked === true) {
    return 'ACCESS_BLOCKED';
  }
  return codeForStatus(status);
}

interface FastApiValidationItem {
  loc?: (string | number)[];
  msg?: string;
}

/**
 * Reads a FastAPI error body. FastAPI sends `{ detail: string }` for
 * `HTTPException` and `{ detail: [{ loc, msg, type }] }` for request validation.
 */
export function parseErrorBody(body: unknown): {
  message?: string;
  fieldErrors?: Record<string, string>;
} {
  if (typeof body === 'string') return body.trim() ? { message: body.trim() } : {};
  if (!body || typeof body !== 'object') return {};

  const record = body as Record<string, unknown>;
  const detail = record.detail ?? record.message ?? record.error;

  if (typeof detail === 'string') return { message: detail };

  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as FastApiValidationItem[]) {
      if (!item?.msg) continue;
      // `loc` is e.g. ["body", "email"]; the last segment is the field.
      const field = item.loc?.length ? String(item.loc[item.loc.length - 1]) : '_';
      fieldErrors[field] ??= item.msg;
    }
    const first = Object.values(fieldErrors)[0];
    return { message: first, fieldErrors };
  }

  if (detail && typeof detail === 'object') {
    const nested = (detail as Record<string, unknown>).message;
    if (typeof nested === 'string') return { message: nested };
  }

  return {};
}

const FALLBACK_MESSAGES: Record<ApiErrorCode, string> = {
  BAD_REQUEST: 'The request could not be processed.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: "You don't have access to this.",
  SUBSCRIPTION_REQUIRED: 'Your organisation’s subscription isn’t active. Ask your administrator to renew it.',
  SUBSCRIPTION_EXPIRED: 'Your organisation’s subscription has expired. Ask your administrator to renew it.',
  ACCESS_BLOCKED: 'Your organisation’s access is blocked. Contact your administrator.',
  NOT_FOUND: 'We couldn’t find what you were looking for.',
  CONFLICT: 'This conflicts with an existing record.',
  VALIDATION: 'Some of the details you entered are invalid.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  SERVER_ERROR: 'Something went wrong on our side. Please try again.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable. Please try again shortly.',
  NETWORK: 'No connection. Check your internet and try again.',
  TIMEOUT: 'The server took too long to respond. Please try again.',
  ABORTED: 'The request was cancelled.',
  PARSE: 'We received an unexpected response from the server.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

export function fallbackMessage(code: ApiErrorCode): string {
  return FALLBACK_MESSAGES[code];
}

/**
 * A message safe to show in the UI. Server-provided text is used for client
 * errors (4xx), where the backend explains what to fix; 5xx and transport
 * failures get a generic message so internals never leak to the user.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const serverText =
      error.kind === 'http' && error.status !== undefined && error.status < 500 ? error.message : undefined;
    return serverText || fallbackMessage(error.code);
  }
  if (error instanceof Error && error.message) return error.message;
  return FALLBACK_MESSAGES.UNKNOWN;
}
