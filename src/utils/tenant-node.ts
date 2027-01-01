/**
 * Reads the few facts access needs, and the tenant's name for Profile, out of `POST /api/get/tenant/node`, the web app's session data.
 * The response also carries the tenant's mail password, SMTP settings, contact details and alerts:
 * none of that is read, so none of it can be kept or logged.
 *
 * Anything missing or of an unexpected type is left unknown. Unknown never locks anyone out: an
 * unknown tenant means no subscription lock and the tenant-dependent workspace items stay hidden.
 */
import type { TenantAccess } from '@/types/auth';

export type TenantNodeFacts = {
  permissions?: string[];
  tenant?: TenantAccess;
  tenantName?: string;
  twoFactorEnabled?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPermissions(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === 'string');
}

const isStringOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';

/** The tenant counts as known only when every field is there with its expected type. */
function readTenant(value: unknown): TenantAccess | undefined {
  if (!isRecord(value)) return undefined;
  const { isPrimary, parentTenantId, subscriptionRequired, subscriptionStatus, subscriptionExpiresAt } = value;
  if (typeof isPrimary !== 'boolean' || typeof subscriptionRequired !== 'boolean') return undefined;
  if (!isStringOrNull(parentTenantId) || !isStringOrNull(subscriptionStatus)) return undefined;
  return {
    isPrimary,
    // An empty id is no parent, as on the web.
    parentTenantId: parentTenantId || null,
    subscriptionRequired,
    subscriptionStatus: subscriptionStatus?.trim().toLowerCase() || null,
    // Only decides which message a locked user sees, so it doesn't make the tenant unknown.
    subscriptionExpiresAt: typeof subscriptionExpiresAt === 'string' && subscriptionExpiresAt ? subscriptionExpiresAt : null,
  };
}

export function readTenantNode(body: unknown): TenantNodeFacts {
  if (!isRecord(body)) return {};
  const user = isRecord(body.user) ? body.user : {};
  const facts: TenantNodeFacts = {};
  const permissions = readPermissions(user.permissions);
  if (permissions) facts.permissions = permissions;
  const tenant = readTenant(body.tenant);
  if (tenant) facts.tenant = tenant;
  const name = isRecord(body.tenant) ? body.tenant.name : undefined;
  if (typeof name === 'string' && name.trim()) facts.tenantName = name.trim();
  if (typeof user.twofa_enabled === 'boolean') facts.twoFactorEnabled = user.twofa_enabled;
  return facts;
}
