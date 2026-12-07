/**
 * Auth types. `*Dto` types mirror the backend's JSON exactly; the rest are the
 * app's own shapes, so a backend rename only touches the mapper in `services/api/session.ts`.
 */

export type UserRole = 'admin' | 'member' | 'analyst' | 'demo' | 'crawler';

export type LicenseName =
  | 'free'
  | 'feeder'
  | 'osint_basic'
  | 'osint_advanced'
  | 'social_mapper'
  | 'pentester'
  | 'maintainer'
  | 'enterprise';

// ---------------------------------------------------------------- wire (DTO)

export interface SessionDto {
  role: UserRole;
  username: string;
  status: string;
  hasOnboarding: boolean;
  subscription: boolean;
  verificationDate: string | null;
  licenses: LicenseName[];
  password_reset_required: boolean;
  password_reset_token: string | null;
}

export interface TokenResponseDto {
  access_token: string;
  token_type: 'bearer';
  session: SessionDto;
}

export interface TwoFactorChallengeDto {
  twofa_required: true;
  temp_token: string;
  username: string;
}

export type LoginResponseDto = TokenResponseDto | TwoFactorChallengeDto;

export interface SignupResponseDto {
  message: string;
  status: string;
  email: string;
}

// ---------------------------------------------------------------- app models

export interface Session {
  role: UserRole;
  username: string;
  status: string;
  hasOnboarding: boolean;
  hasSubscription: boolean;
  verifiedAt: string | null;
  licenses: LicenseName[];
}

export interface TwoFactorChallenge {
  tempToken: string;
  username: string;
}

export type LoginResult =
  | { status: 'authenticated'; session: Session }
  | { status: 'two_factor_required'; challenge: TwoFactorChallenge }
  /** The account must set a new password before it can be used. Nothing is persisted. */
  | { status: 'password_reset_required'; resetToken: string };

export interface Credentials {
  /** Email address or username. */
  username: string;
  password: string;
}

export interface SignupInput {
  username: string;
  email: string;
  password: string;
}

export type SessionState =
  /** Restoring from secure storage at launch. */
  | { status: 'loading' }
  | { status: 'signed_out'; reason?: 'logout' | 'expired' }
  | { status: 'signed_in'; session: Session };

/** A token response, decoded. */
export interface TokenGrant {
  accessToken: string;
  session: Session;
  /** Set when the backend demands a new password before the account can be used. */
  passwordResetToken: string | null;
}
