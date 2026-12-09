/**
 * Settings of the signed-in account (spec §3.8–3.10): change password, turn 2FA on or off, delete
 * the account. Password changes and 2FA all go through POST /api/update/current/user, which needs
 * the current username in the body.
 *
 * The server reports a wrong password or 2FA code as a 400 with only a `detail` string, so the
 * errors are turned here into field errors the forms can show under the right field:
 * `current_password` and `twofa_code`. Forms map them with `serverFields`.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { api, ApiError, clearSession, getSessionState, updateSession } from '@/services/api';
import type { TwoFactorSetup, TwoFactorSetupDto } from '@/types/auth';

export const WRONG_PASSWORD_MESSAGE = 'That password is incorrect.';
const WRONG_CODE_MESSAGE = 'That code is incorrect. Check your authenticator app and try again.';

/** The server forgot a pending 2FA setup (it expires); the user must start again from step 1. */
const SETUP_EXPIRED_PATTERN = /expired/i;
const WRONG_PASSWORD_PATTERN = /invalid password/i;

function currentUsername(): string {
  const state = getSessionState();
  if (state.status !== 'signed_in') {
    throw new ApiError({
      kind: 'http',
      code: 'UNAUTHORIZED',
      message: 'Your session has expired. Please sign in again.',
      method: 'POST',
      url: ENDPOINTS.account.updateCurrentUser,
      status: 401,
    });
  }
  return state.session.username;
}

/** Re-throws a 400 whose message matches `pattern` as an error on `field`. */
function asFieldError(error: unknown, pattern: RegExp | null, field: string, message: string): unknown {
  if (!(error instanceof ApiError) || error.code !== 'BAD_REQUEST') return error;
  if (pattern && !pattern.test(error.message)) return error;
  return new ApiError({
    kind: error.kind,
    code: error.code,
    message,
    method: error.method,
    url: error.url,
    status: error.status,
    body: error.body,
    fieldErrors: { [field]: message },
    cause: error,
  });
}

const wrongPassword = (error: unknown) =>
  asFieldError(error, WRONG_PASSWORD_PATTERN, 'current_password', WRONG_PASSWORD_MESSAGE);

/** True when confirming 2FA failed because the setup expired, so step 1 must be done again. */
export function isTwoFactorSetupExpired(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'BAD_REQUEST' && SETUP_EXPIRED_PATTERN.test(error.message);
}

// ------------------------------------------------------------------ password

export async function changePassword(currentPassword: string, password: string): Promise<void> {
  try {
    await api.post(ENDPOINTS.account.updateCurrentUser, {
      username: currentUsername(),
      current_password: currentPassword,
      password,
    });
  } catch (error) {
    throw wrongPassword(error);
  }
}

// ------------------------------------------------------------------ two-factor

/** Step 1 of turning on 2FA: checks the password and returns the secret for the authenticator. */
export async function startTwoFactorSetup(currentPassword: string): Promise<TwoFactorSetup> {
  let body: TwoFactorSetupDto;
  try {
    body = await api.post<TwoFactorSetupDto>(ENDPOINTS.account.updateCurrentUser, {
      username: currentUsername(),
      current_password: currentPassword,
      twofa_enabled: true,
    });
  } catch (error) {
    throw wrongPassword(error);
  }

  const setup = body?.twofa_setup;
  if (!setup || typeof setup.secret !== 'string' || typeof setup.provisioning_uri !== 'string') {
    throw new ApiError({
      kind: 'parse',
      code: 'PARSE',
      message: 'We received an unexpected response from the server.',
      method: 'POST',
      url: ENDPOINTS.account.updateCurrentUser,
      body,
    });
  }
  return { secret: setup.secret, provisioningUri: setup.provisioning_uri };
}

/** Step 2: confirms the setup with a code from the authenticator, which turns 2FA on. */
export async function confirmTwoFactorSetup(code: string): Promise<void> {
  try {
    await api.post(ENDPOINTS.account.updateCurrentUser, {
      username: currentUsername(),
      twofa_enabled: true,
      twofa_code: code,
    });
  } catch (error) {
    // An expired setup is not the code's fault: the screen sends the user back to step 1.
    if (isTwoFactorSetupExpired(error)) throw error;
    throw asFieldError(error, null, 'twofa_code', WRONG_CODE_MESSAGE);
  }
  await updateSession({ twoFactorEnabled: true });
}

export async function disableTwoFactor(currentPassword: string): Promise<void> {
  try {
    await api.post(ENDPOINTS.account.updateCurrentUser, {
      username: currentUsername(),
      current_password: currentPassword,
      twofa_enabled: false,
    });
  } catch (error) {
    throw wrongPassword(error);
  }
  await updateSession({ twoFactorEnabled: false });
}

// ------------------------------------------------------------------ deletion

/** Deletes the account, then ends the session; the root layout shows the sign-in screens. */
export async function deleteAccount(currentPassword: string): Promise<void> {
  try {
    await api.post(ENDPOINTS.account.delete, { current_password: currentPassword });
  } catch (error) {
    throw wrongPassword(error);
  }
  // The token belongs to an account that no longer exists, so there is nothing to revoke.
  await clearSession('logout');
}
