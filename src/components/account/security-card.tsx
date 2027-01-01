import { SettingsDivider, SettingsLink, SettingsSection } from '@/components/account/settings-section';
import { ICONS } from '@/constants/icons';
import { PROFILE_PLANNED } from '@/constants/menu';
import { TWO_FACTOR_ROLES } from '@/constants/roles';
import type { Session } from '@/types/auth';

function twoFactorStatus(session: Session | null): string {
  if (session && !TWO_FACTOR_ROLES.includes(session.role)) return 'Not available';
  // Not known (e.g. a session stored before this was tracked) counts as not enabled.
  return session?.twoFactorEnabled === true ? 'Enabled' : 'Not enabled';
}

/** Password, two-factor authentication, recovery key, TAXII and the tenant. Each opens its own screen. */
export function SecurityCard({ session }: { session: Session | null }) {
  const { taxii, tenantSettings } = PROFILE_PLANNED;
  return (
    <SettingsSection title="Security">
      <SettingsLink icon={ICONS.key} label="Change password" href="/security/change-password" />
      <SettingsDivider />
      <SettingsLink
        icon={ICONS.shield}
        label="2 factor authentication"
        value={twoFactorStatus(session)}
        href="/security/two-factor"
      />
      <SettingsDivider />
      <SettingsLink icon={ICONS.recoveryKey} label="Recovery key" href="/security/recovery-key" />
      <SettingsDivider />
      <SettingsLink icon={taxii.icon} label={taxii.title} href={`/module/planned?item=${taxii.planned}`} />
      <SettingsDivider />
      <SettingsLink
        icon={tenantSettings.icon}
        label={tenantSettings.title}
        href={`/module/planned?item=${tenantSettings.planned}`}
      />
    </SettingsSection>
  );
}
