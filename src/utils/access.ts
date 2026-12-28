/**
 * What a user may open, and why not when they may not. Every screen, menu and route asks here rather
 * than checking roles or licences itself. These rules only decide what the app shows: the server
 * enforces access, so its refusals still have to be handled.
 *
 * They follow the web app's `LicenseService` and sidebar for tenant users. There are no rules for the
 * platform admin: its modules follow its licences and it gets no workspace items of its own.
 */
import type { LicenseName, TenantAccess, UserRole } from '@/types/auth';
import { isUnlocked, licenseThatUnlocks, type ModuleRequirement } from '@/utils/licenses';

/** The facts access depends on. `permissions` and `tenant` are left out until they are known. */
export type AccessUser = {
  role: UserRole;
  licenses: readonly LicenseName[];
  permissions?: readonly string[];
  tenant?: TenantAccess;
};

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; reason: 'role' }
  | { allowed: false; reason: 'license'; needs: LicenseName }
  /** `expired`: the subscription ran out, as opposed to never having been taken. */
  | { allowed: false; reason: 'subscription'; expired: boolean };

export type WorkspaceItem =
  | 'alerts'
  | 'account'
  | 'vault'
  | 'cases'
  | 'monitoring'
  | 'ioc'
  | 'tenantSettings'
  | 'users'
  | 'statistics'
  | 'systemSettings'
  | 'billing'
  | 'backup'
  | 'subTenants'
  | 'takedowns';

const ALLOWED: AccessDecision = { allowed: true };

/** Items that stay open while the subscription is inactive. */
const OPEN_WITHOUT_SUBSCRIPTION: readonly WorkspaceItem[] = ['alerts', 'account', 'billing'];

/** Runs its tenant: a member with the maintainer licence. The licence adds nothing to other roles' menus, as on the web. */
export function isMaintainer({ role, licenses }: AccessUser): boolean {
  return role === 'member' && licenses.includes('maintainer');
}

/** The tenant needs a subscription and has none running. Unknown tenant data never locks anyone out. */
export function isSubscriptionLocked({ role, tenant }: AccessUser): boolean {
  if (role === 'admin' || !tenant?.subscriptionRequired) return false;
  return tenant.subscriptionStatus !== 'active' && tenant.subscriptionStatus !== 'trialing';
}

/** Statuses the web counts as a subscription that ran out. */
const ENDED_STATUSES = ['expired', 'canceled', 'past_due', 'unpaid', 'incomplete_expired'];

/** A lock because the subscription ran out, as the web tells it apart: by its status or an end date. */
function subscriptionLock({ tenant }: AccessUser): AccessDecision {
  const expired =
    ENDED_STATUSES.includes(tenant?.subscriptionStatus ?? '') || Boolean(tenant?.subscriptionExpiresAt);
  return { allowed: false, reason: 'subscription', expired };
}

/** Whether the user may use what only needs a running subscription, such as reports. */
export function subscriptionAccess(user: AccessUser): AccessDecision {
  return isSubscriptionLocked(user) ? subscriptionLock(user) : ALLOWED;
}

/** The two searches: Deep Search (the Search tab) and IOC (Home). */
export type HomeSearch = 'deep' | 'ioc';

/** IOC search looks in stealer logs, which only some licences include (spec §5.2). */
const IOC_REQUIRES: ModuleRequirement = { module: 'stealer_logs' };

/**
 * Whether the searches are offered at all. As the web's homepage (`home-search`), only the platform
 * admin and users with the enterprise or maintainer licence get the search bar and its tabs; the
 * maintainer licence counts here whatever the role, as it does there.
 */
function hasHomeSearch({ role, licenses }: AccessUser): boolean {
  return role === 'admin' || licenses.includes('enterprise') || licenses.includes('maintainer');
}

/**
 * Whether the user may run a search. A `license` refusal means the search isn't the
 * user's at all, so it is hidden; a `subscription` one is shown locked, as it can come back.
 */
export function searchAccess(user: AccessUser, search: HomeSearch): AccessDecision {
  if (!hasHomeSearch(user)) return { allowed: false, reason: 'license', needs: 'enterprise' };
  if (search === 'ioc' && !isUnlocked(user.licenses, IOC_REQUIRES)) {
    return { allowed: false, reason: 'license', needs: licenseThatUnlocks(IOC_REQUIRES) };
  }
  return subscriptionAccess(user);
}

/** Whether the search is shown, perhaps locked: it isn't when the user's licences don't include it. */
export function isSearchOffered(user: AccessUser, search: HomeSearch): boolean {
  const access = searchAccess(user, search);
  return access.allowed || access.reason !== 'license';
}

/**
 * Whether a module is listed, perhaps locked: it isn't when the user's licences don't include it, even
 * while the subscription is inactive.
 */
export function isModuleOffered(user: AccessUser, requires: ModuleRequirement): boolean {
  return isUnlocked(user.licenses, requires);
}

/** Whether the user may use a module, or a search that needs a licence. */
export function moduleAccess(user: AccessUser, requires: ModuleRequirement): AccessDecision {
  if (isSubscriptionLocked(user)) return subscriptionLock(user);
  if (isUnlocked(user.licenses, requires)) return ALLOWED;
  return { allowed: false, reason: 'license', needs: licenseThatUnlocks(requires) };
}

/** Whether the item is meant for this kind of user, whatever the subscription's state. */
function isOffered(user: AccessUser, item: WorkspaceItem): boolean {
  const { role, permissions, tenant } = user;
  const maintainer = isMaintainer(user);
  switch (item) {
    case 'alerts':
    case 'account':
      return true;
    case 'vault':
      return role !== 'demo';
    case 'cases':
      return (
        maintainer ||
        ((role === 'member' || role === 'analyst') && permissions?.includes('case_management') === true)
      );
    case 'monitoring':
    case 'ioc':
    case 'tenantSettings':
    case 'users':
    case 'statistics':
    case 'systemSettings':
      return maintainer;
    // These depend on the tenant, so they stay hidden until its data is known.
    case 'billing':
      return maintainer && tenant?.subscriptionRequired === true;
    case 'backup':
      return maintainer && tenant !== undefined && !tenant.parentTenantId;
    case 'subTenants':
    case 'takedowns':
      return maintainer && tenant?.isPrimary === true;
  }
}

/** Whether the user may open a workspace item. */
export function workspaceAccess(user: AccessUser, item: WorkspaceItem): AccessDecision {
  if (!isOffered(user, item)) return { allowed: false, reason: 'role' };
  if (isSubscriptionLocked(user) && !OPEN_WITHOUT_SUBSCRIPTION.includes(item)) return subscriptionLock(user);
  return ALLOWED;
}
