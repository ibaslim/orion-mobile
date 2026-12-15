/**
 * Typed, validated access to build-time configuration.
 *
 * Expo inlines `EXPO_PUBLIC_*` variables at bundle time, and only when they are
 * read with static dot notation (`process.env.EXPO_PUBLIC_X`). Don't destructure
 * `process.env` or index it with a string: the value would be `undefined`.
 * These values ship in plain text in the bundle, so never put secrets here.
 */

function required(name: string, value: string | undefined): string {
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local, set it, and restart Metro.`,
    );
  }
  return value.trim();
}

function parseUrl(name: string, value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('unsupported protocol');
    }
  } catch {
    throw new Error(`${name} must be an absolute http(s) URL, got "${value}".`);
  }
  return value.replace(/\/+$/, '');
}

function parsePositiveInt(name: string, value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer, got "${value}".`);
  }
  return parsed;
}

export const env = Object.freeze({
  /** Backend origin without a trailing slash, e.g. `https://api.example.com`. Paths include `/api`. */
  apiUrl: parseUrl('EXPO_PUBLIC_API_URL', required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL)),
  /** Per-request timeout in milliseconds. */
  apiTimeoutMs: parsePositiveInt('EXPO_PUBLIC_API_TIMEOUT_MS', process.env.EXPO_PUBLIC_API_TIMEOUT_MS, 180_000),
});
