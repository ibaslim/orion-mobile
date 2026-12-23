/**
 * Phase 1 auth flows (spec §3). Sign-in functions start the session themselves; screens only
 * branch on the returned `LoginResult`.
 *
 * `cookie_only` is never sent: without it the backend returns the bearer token in the body,
 * which is what a native client needs.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { raiseCurtain } from '@/lib/curtain';
import { api, ApiError, getErrorMessage } from '@/services/api';
import {
  clearSession,
  getAccessToken,
  isBlockedRole,
  parseTokenResponse,
  revokeToken,
  startSession,
} from '@/services/api/session';
import type {
  Credentials,
  LoginResponseDto,
  LoginResult,
  SignupInput,
  SignupResponseDto,
  TokenGrant,
  TwoFactorChallenge,
} from '@/types/auth';

// ------------------------------------------------------------------ errors

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_BLOCKED'
  | 'APPROVAL_PENDING'
  | 'ACCOUNT_NOT_FOUND'
  | 'INVALID_TWO_FACTOR_CODE'
  /** The account's role may not use the mobile app (e.g. `crawler`). */
  | 'ROLE_NOT_ALLOWED';

const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  INVALID_CREDENTIALS: 'Incorrect username or password.',
  ACCOUNT_BLOCKED: 'This account has been disabled. Contact your administrator.',
  APPROVAL_PENDING: 'Your organisation’s account is awaiting approval.',
  ACCOUNT_NOT_FOUND: 'We couldn’t find this account.',
  INVALID_TWO_FACTOR_CODE: 'That code is incorrect or has expired.',
  ROLE_NOT_ALLOWED: 'This account can’t sign in to the mobile app.',
};

/** A sign-in rejection the user can act on. Transport failures stay `ApiError`. */
export class AuthError extends Error {
  override readonly name = 'AuthError';
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, options?: { cause?: unknown }) {
    super(AUTH_ERROR_MESSAGES[code], options);
    this.code = code;
  }
}

/**
 * The login endpoint reports every rejection as 401 with a different `detail` string, so the
 * string is the only signal. Order matters: "account not found" must not read as bad credentials.
 */
const LOGIN_DETAIL_PATTERNS: readonly [RegExp, AuthErrorCode][] = [
  [/blocked|disabled/i, 'ACCOUNT_BLOCKED'],
  [/approval pending/i, 'APPROVAL_PENDING'],
  [/not found/i, 'ACCOUNT_NOT_FOUND'],
  [/invalid user or password/i, 'INVALID_CREDENTIALS'],
];

function toLoginError(error: unknown, fallback: AuthErrorCode = 'INVALID_CREDENTIALS'): unknown {
  if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 403)) return error;
  const match = LOGIN_DETAIL_PATTERNS.find(([pattern]) => pattern.test(error.message));
  return new AuthError(match?.[1] ?? fallback, { cause: error });
}

/** UI message for any error thrown by the auth flows. */
export function getAuthErrorMessage(error: unknown): string {
  return error instanceof AuthError ? error.message : getErrorMessage(error);
}

// ------------------------------------------------------------------ sign-in

/** `twoFactorEnabled`: what this sign-in showed about 2FA, if anything (see `Session.twoFactorEnabled`). */
async function acceptGrant(parsed: TokenGrant, twoFactorEnabled?: boolean): Promise<LoginResult> {
  const grant = { ...parsed, session: { ...parsed.session, twoFactorEnabled } };
  if (isBlockedRole(grant.session)) {
    void revokeToken(grant.accessToken);
    throw new AuthError('ROLE_NOT_ALLOWED');
  }
  if (grant.passwordResetToken) {
    // The account is unusable until the password changes; keep nothing.
    return { status: 'password_reset_required', resetToken: grant.passwordResetToken };
  }
  await startSession(grant);
  return { status: 'authenticated', session: grant.session };
}

/** Signs in with username/email and password. May return a 2FA challenge instead. */
export async function login({ username, password }: Credentials): Promise<LoginResult> {
  let body: LoginResponseDto;
  try {
    body = await api.postForm<LoginResponseDto>(ENDPOINTS.auth.token, { username, password }, { auth: 'none' });
  } catch (error) {
    throw toLoginError(error);
  }

  if ('twofa_required' in body && body.twofa_required) {
    const challenge: TwoFactorChallenge = { tempToken: body.temp_token, username: body.username };
    return { status: 'two_factor_required', challenge };
  }
  // A token without a 2FA challenge means 2FA is off for this account.
  return acceptGrant(parseTokenResponse(body, 'POST', ENDPOINTS.auth.token), false);
}

/** Completes a 2FA login with the code from the user's authenticator. */
export async function verifyTwoFactor(challenge: TwoFactorChallenge, code: string): Promise<LoginResult> {
  let body: unknown;
  try {
    body = await api.post(ENDPOINTS.auth.twoFactorVerify, { code }, { auth: { bearer: challenge.tempToken } });
  } catch (error) {
    throw toLoginError(error, 'INVALID_TWO_FACTOR_CODE');
  }
  return acceptGrant(parseTokenResponse(body, 'POST', ENDPOINTS.auth.twoFactorVerify), true);
}

export async function loginDemo(): Promise<LoginResult> {
  let body: unknown;
  try {
    body = await api.post(ENDPOINTS.auth.demo, undefined, { auth: 'none' });
  } catch (error) {
    throw toLoginError(error);
  }
  return acceptGrant(parseTokenResponse(body, 'POST', ENDPOINTS.auth.demo));
}

/** Signs out locally at once (behind the curtain), then tells the server. */
export async function logout(): Promise<void> {
  const token = getAccessToken();
  await raiseCurtain();
  await clearSession('logout');
  if (token) await revokeToken(token);
}

// ------------------------------------------------------------------ account

/** Creates an account, which then waits for verification. */
export function signup(input: SignupInput): Promise<SignupResponseDto> {
  return api.post<SignupResponseDto>(ENDPOINTS.auth.signup, input, { auth: 'none' });
}

/** Emails a new verification link. Rate-limited to once per 60 seconds. */
export function resendVerificationEmail(credentials: Credentials): Promise<void> {
  return api.post<void>(ENDPOINTS.auth.resendVerification, credentials, { auth: 'none' });
}

export function verifyEmail(verificationToken: string, password: string): Promise<void> {
  return api.post<void>(
    `${ENDPOINTS.auth.verifyEmail}/${encodeURIComponent(verificationToken)}`,
    { password },
    { auth: 'none' },
  );
}

/** Emails a password reset link. */
export function forgotPassword(email: string): Promise<void> {
  return api.post<void>(ENDPOINTS.auth.forgotPassword, { email }, { auth: 'none' });
}

/** Resets 2FA and password with a recovery key. */
export function recoverAccount(recoveryKey: string): Promise<void> {
  return api.post<void>(ENDPOINTS.auth.recover, { recovery_key: recoveryKey }, { auth: 'none' });
}

/** Sets a new password with a token from a reset email or a forced reset at login. */
export function updatePassword(resetToken: string, password: string): Promise<void> {
  return api.post<void>(ENDPOINTS.auth.updatePassword, { token: resetToken, password }, { auth: 'none' });
}
