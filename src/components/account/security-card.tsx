import { SettingsDivider, SettingsLink, SettingsSection } from '@/components/account/settings-section';
import { ACCOUNT_DELETION_ROLES, TWO_FACTOR_ROLES } from '@/constants/roles';
import type { Session } from '@/types/auth';

/** "Enabled" shows as a green badge; anything else as a plain value. */
function twoFactorStatus(session: Session | null): { badge?: string; value?: string } {
  if (session && !TWO_FACTOR_ROLES.includes(session.role)) return { value: 'Not available' };
  // Not known (e.g. a session stored before this was tracked) counts as not enabled.
  return session?.twoFactorEnabled === true ? { badge: 'Enabled' } : { value: 'Not enabled' };
}

/**
 * Recovery key, password, two-factor authentication and, last, deleting the account. Each opens its own screen to do the work.
 * Account deletion is listed only for the roles that may delete their own account (spec §3.9).
 */
export function SecurityCard({ session }: { session: Session | null }) {
  const canDelete = session !== null && ACCOUNT_DELETION_ROLES.includes(session.role);

  return (
    <SettingsSection title="Account & Security">
      <SettingsLink label="Recovery Key" href="/security/recovery-key" />
      <SettingsDivider />
      <SettingsLink label="Update Password" href="/security/change-password" />
      <SettingsDivider />
      <SettingsLink label="2FA" {...twoFactorStatus(session)} href="/security/two-factor" />
      {canDelete ? (
        <>
          <SettingsDivider />
          <SettingsLink label="Delete Account" href="/security/delete-account" danger />
        </>
      ) : null}
    </SettingsSection>
  );
}
