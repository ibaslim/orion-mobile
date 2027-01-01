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
  /**
   * Whether 2FA is on. The session payload doesn't carry it, so the app learns it from how sign-in
   * went (a 2FA challenge means on) and from turning it on or off here. Undefined when not known,
   * e.g. after a demo sign-in or a session stored by an older build.
   */
  twoFactorEnabled?: boolean;
  /** Extra rights such as `case_management`, from the tenant data. Undefined until it loads. */
  permissions?: string[];
  /** Where the user's tenant stands, from the tenant data. Undefined until it loads. */
  tenant?: TenantAccess;
  /** The company's name, from the tenant data. Undefined until it loads, or when it has none. */
  tenantName?: string;
}

/** The parts of the tenant data access depends on (`services/tenant-access.ts`). */
export interface TenantAccess {
  isPrimary: boolean;
  /** Null for a tenant that isn't under another one. */
  parentTenantId: string | null;
  subscriptionRequired: boolean;
  /** Lower case, e.g. `active` or `trialing`; null when there is none. */
  subscriptionStatus: string | null;
  /** Set once a subscription has ended. Optional: data stored by an older build lacks it. */
  subscriptionExpiresAt?: string | null;
}

/** Step 1 of turning on 2FA: the secret to add to an authenticator app (spec §3.10). */
export interface TwoFactorSetupDto {
  message: string;
  twofa_setup: {
    secret: string;
    provisioning_uri: string;
  };
}

export interface TwoFactorSetup {
  /** Base32 secret, for typing into an authenticator by hand. */
  secret: string;
  /** `otpauth://totp/...` link: opens an authenticator app, or can be shown as a QR code. */
  provisioningUri: string;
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
