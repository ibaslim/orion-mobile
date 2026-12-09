/**
 * Settings of the signed-in account (spec §3.8–3.9): change password and delete the account.
 * Password changes go through POST /api/update/current/user, which needs the current username in
 * the body.
 *
 * The server reports a wrong password as a 400 with only a `detail` string, so it is turned here
 * into a `current_password` field error the forms can show under the field. Forms map it with
 * `serverFields`.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { api, ApiError, clearSession, getSessionState } from '@/services/api';

export const WRONG_PASSWORD_MESSAGE = 'That password is incorrect.';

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
