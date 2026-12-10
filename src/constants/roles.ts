import type { UserRole } from '@/types/auth';

/** Roles that may not sign in to the mobile app (spec §5.1: crawler is an internal service role). */
export const BLOCKED_ROLES: readonly UserRole[] = ['crawler'];

/** Roles that may turn two-factor authentication on or off (spec §3.10: the server refuses demo). */
export const TWO_FACTOR_ROLES: readonly UserRole[] = ['admin', 'member', 'analyst'];

/** Roles that may delete their own account (spec §3.9). */
export const ACCOUNT_DELETION_ROLES: readonly UserRole[] = ['member', 'analyst'];
