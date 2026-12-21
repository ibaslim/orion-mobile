/**
 * The user types the access preview (development builds only) can stand in for: one per row of the
 * matrix in docs/role-license-access-plan.md, plus the subscription states. Only the facts the access
 * rules read are set; the server still answers as the real account.
 */
import type { TenantAccess } from '@/types/auth';
import type { AccessUser } from '@/utils/access';

export type AccessPreset = {
  id: string;
  label: string;
  detail: string;
  user: AccessUser;
};

const ROOT: TenantAccess = { isPrimary: false, parentTenantId: null, subscriptionRequired: false, subscriptionStatus: null };

export const ACCESS_PRESETS: readonly AccessPreset[] = [
  {
    id: 'free',
    label: 'Free analyst',
    detail: 'General Intelligence only, no searches on Home',
    user: { role: 'analyst', licenses: ['free'], permissions: [], tenant: ROOT },
  },
  {
    id: 'osint-basic',
    label: 'OSINT Basic member',
    detail: 'Most modules, no stealer logs, no searches on Home',
    user: { role: 'member', licenses: ['osint_basic'], permissions: [], tenant: ROOT },
  },
  {
    id: 'osint-advanced',
    label: 'OSINT Advanced member',
    detail: 'Every module, no searches on Home',
    user: { role: 'member', licenses: ['osint_advanced'], permissions: [], tenant: ROOT },
  },
  {
    id: 'social-mapper',
    label: 'Social Mapper member',
    detail: 'Stealer logs only',
    user: { role: 'member', licenses: ['social_mapper'], permissions: [], tenant: ROOT },
  },
  {
    id: 'enterprise',
    label: 'Enterprise analyst',
    detail: 'Everything, with Case Management',
    user: { role: 'analyst', licenses: ['enterprise'], permissions: ['case_management'], tenant: ROOT },
  },
  {
    id: 'maintainer',
    label: 'Maintainer, OSINT Basic',
    detail: 'Deep Search but no IOC, tenant admin items',
    user: { role: 'member', licenses: ['osint_basic', 'maintainer'], permissions: [], tenant: ROOT },
  },
  {
    id: 'primary-maintainer',
    label: 'Primary maintainer, Enterprise',
    detail: 'Everything, plus Sub-Tenants and Take-Down',
    user: { role: 'member', licenses: ['enterprise', 'maintainer'], permissions: [], tenant: { ...ROOT, isPrimary: true } },
  },
  {
    id: 'demo',
    label: 'Demo',
    detail: 'Licensed modules, no Vault',
    user: { role: 'demo', licenses: ['osint_basic'], permissions: [], tenant: ROOT },
  },
  {
    id: 'expired',
    label: 'Enterprise, subscription expired',
    detail: 'Searches, modules and reports locked',
    user: {
      role: 'analyst',
      licenses: ['enterprise'],
      permissions: [],
      tenant: { ...ROOT, subscriptionRequired: true, subscriptionStatus: 'canceled' },
    },
  },
  {
    id: 'unsubscribed',
    label: 'Maintainer, never subscribed',
    detail: 'Locked, with the maintainer’s message',
    user: {
      role: 'member',
      licenses: ['enterprise', 'maintainer'],
      permissions: [],
      tenant: { ...ROOT, subscriptionRequired: true, subscriptionStatus: null },
    },
  },
];
