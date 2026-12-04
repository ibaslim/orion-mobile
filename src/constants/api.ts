/** Timing for the HTTP client and session. Tokens live 30 minutes (spec §3.4). */

/** Renew the access token this long before it expires. */
export const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;
/** Used when a token carries no readable `exp`. */
export const TOKEN_FALLBACK_REFRESH_MS = 20 * 60_000;
/** Never schedule a refresh sooner than this. */
export const TOKEN_MIN_REFRESH_DELAY_MS = 30_000;
/** Wait before trying again after a refresh failed for a transient reason (offline, 5xx). */
export const TOKEN_RETRY_REFRESH_MS = 60_000;

/** Extra attempts for a GET after a transient failure. Other methods default to none. */
export const DEFAULT_GET_RETRIES = 2;
export const RETRY_BACKOFF_BASE_MS = 400;
export const RETRY_BACKOFF_MAX_MS = 8_000;
/** Cap on how long a server's `Retry-After` can make us wait. */
export const RETRY_AFTER_MAX_SECONDS = 30;

/** Logout is best-effort; don't keep the user waiting on it. */
export const LOGOUT_TIMEOUT_MS = 8_000;
