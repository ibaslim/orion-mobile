/**
 * Client-side checks that mirror the backend's signup rules, so forms can
 * explain a problem before a round trip. The backend stays authoritative
 * (it also rejects free/personal email domains, which isn't checked here).
 * Each validator returns an error message, or `null` when the value is valid.
 */

const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{7,19}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_SPECIAL_PATTERN = /[!@#$%^&*(),.?":{}|<>]/;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 256;

export function validateUsername(value: string): string | null {
  if (value.length < 8 || value.length > 20) return 'Username must be 8–20 characters.';
  if (!/^[A-Za-z]/.test(value)) return 'Username must start with a letter.';
  if (!USERNAME_PATTERN.test(value)) return 'Use only letters, numbers, _ and -.';
  return null;
}

export function validateEmail(value: string): string | null {
  return EMAIL_PATTERN.test(value.trim()) ? null : 'Enter a valid company email address.';
}

export function validatePassword(value: string): string | null {
  if (value.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (value.length > PASSWORD_MAX_LENGTH) return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  if (!/[A-Z]/.test(value)) return 'Include at least one uppercase letter.';
  if (!/[a-z]/.test(value)) return 'Include at least one lowercase letter.';
  if (!/[0-9]/.test(value)) return 'Include at least one number.';
  if (!PASSWORD_SPECIAL_PATTERN.test(value)) return 'Include at least one special character.';
  return null;
}

export function validateTwoFactorCode(value: string): string | null {
  return /^\d{6}$/.test(value) ? null : 'Enter the 6-digit code.';
}
