/**
 * Hand-off between sign-in steps that are separate screens. Kept in memory on purpose: a 2FA
 * challenge or reset token is only useful for the current session and must not survive a restart.
 */
import type { TwoFactorChallenge } from '@/types/auth';

let twoFactorChallenge: TwoFactorChallenge | null = null;
let resetToken: string | null = null;

export function setPendingTwoFactor(challenge: TwoFactorChallenge) {
  twoFactorChallenge = challenge;
}

export function getPendingTwoFactor(): TwoFactorChallenge | null {
  return twoFactorChallenge;
}

export function clearPendingTwoFactor() {
  twoFactorChallenge = null;
}

export function setPendingResetToken(token: string) {
  resetToken = token;
}

export function getPendingResetToken(): string | null {
  return resetToken;
}

export function clearPendingResetToken() {
  resetToken = null;
}
