/**
 * What a user's licences unlock (spec §5.2). A user's rights are the union of their licences.
 */
import type { LicenseName } from '@/types/auth';

/** Module keys the licences grant, as the backend and web app name them. */
export type LicenseModule =
  | 'general'
  | 'feeder'
  | 'breach'
  | 'marketplace'
  | 'exploit'
  | 'defacement'
  | 'social'
  | 'feed'
  | 'stealer_logs'
  | 'social_mapper';

/** Extra rights some licences carry beyond modules. */
export type LicenseFlag = 'apt_intel' | 'scanning' | 'cti_graph' | 'geo_fencing';

type LicenseRule = { modules: readonly LicenseModule[] | 'all'; flags: readonly LicenseFlag[] };

const OSINT_BASIC: readonly LicenseModule[] = [
  'general',
  'breach',
  'marketplace',
  'exploit',
  'defacement',
  'social',
  'feed',
];

const RULES: Record<LicenseName, LicenseRule> = {
  free: { modules: ['general'], flags: [] },
  feeder: { modules: ['feeder'], flags: [] },
  osint_basic: { modules: OSINT_BASIC, flags: ['apt_intel'] },
  osint_advanced: { modules: [...OSINT_BASIC, 'stealer_logs'], flags: ['apt_intel', 'cti_graph', 'geo_fencing'] },
  social_mapper: { modules: ['stealer_logs', 'social_mapper'], flags: [] },
  pentester: { modules: [], flags: ['scanning'] },
  maintainer: { modules: [], flags: [] },
  enterprise: { modules: 'all', flags: ['apt_intel', 'scanning', 'cti_graph', 'geo_fencing'] },
};

/** What a module needs: one module key or one flag. `enterprise` means only Enterprise unlocks it. */
export type ModuleRequirement = { module: LicenseModule } | { flag: LicenseFlag } | 'enterprise';

function licenseGrants(license: LicenseName, requirement: ModuleRequirement): boolean {
  const rule: LicenseRule | undefined = RULES[license];
  if (!rule) return false;
  if (rule.modules === 'all') return true;
  if (requirement === 'enterprise') return false;
  if ('module' in requirement) return rule.modules.includes(requirement.module);
  return rule.flags.includes(requirement.flag);
}

export function isUnlocked(licenses: readonly LicenseName[], requirement: ModuleRequirement): boolean {
  return licenses.some((license) => licenseGrants(license, requirement));
}

/** Licences in the order to suggest them, cheapest first. */
const UPGRADE_ORDER: readonly LicenseName[] = [
  'free',
  'osint_basic',
  'social_mapper',
  'pentester',
  'osint_advanced',
  'enterprise',
];

/** The first licence that would unlock a requirement, to name on a locked module. */
export function licenseThatUnlocks(requirement: ModuleRequirement): LicenseName {
  return UPGRADE_ORDER.find((license) => licenseGrants(license, requirement)) ?? 'enterprise';
}
