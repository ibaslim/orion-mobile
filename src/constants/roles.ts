import type { UserRole } from '@/types/auth';

/** Roles that may not sign in to the mobile app (spec §5.1: crawler is an internal service role). */
export const BLOCKED_ROLES: readonly UserRole[] = ['crawler'];
