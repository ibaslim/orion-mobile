import { SettingsDivider, SettingsLink, SettingsSection } from '@/components/account/settings-section';
import { ACCOUNT_DELETION_ROLES, TWO_FACTOR_ROLES } from '@/constants/roles';
import type { Session } from '@/types/auth';

function twoFactorStatus(session: Session | null): string {
  if (session && !TWO_FACTOR_ROLES.includes(session.role)) return 'Not available';
  // Not known (e.g. a session stored before this was tracked) counts as not enabled.
  return session?.twoFactorEnabled === true ? 'Enabled' : 'Not enabled';
}

/**
 * Recovery key, password, two-factor authentication and, last, deleting the account. Each opens its
 * own screen to do the work. Account deletion is listed only for the roles that may delete their own
 * account (spec §3.9).
 */
export function SecurityCard({ session }: { session: Session | null }) {
  const canDelete = session !== null && ACCOUNT_DELETION_ROLES.includes(session.role);

  return (
    <SettingsSection title="Account & security">
      <SettingsLink label="Recovery Key" detail="Generate a key for account recovery" href="/security/recovery-key" />
      <SettingsDivider />
      <SettingsLink label="Update Password" detail="Set a new password for your account" href="/security/change-password" />
      <SettingsDivider />
      <SettingsLink label="2FA" value={twoFactorStatus(session)} href="/security/two-factor" />
      {canDelete ? (
        <>
          <SettingsDivider />
          <SettingsLink
            label="Delete Account"
            detail="Permanently delete your account"
            href="/security/delete-account"
            danger
          />
        </>
      ) : null}
    </SettingsSection>
  );
}
