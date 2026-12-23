import { useState } from 'react';
import { View } from 'react-native';

import { AccountCard } from '@/components/account/account-card';
import { PreferencesCard } from '@/components/account/preferences-card';
import { SecurityCard } from '@/components/account/security-card';
import { SettingsDivider, SettingsInfo, SettingsLink, SettingsSection } from '@/components/account/settings-section';
import { PlaceholderTab } from '@/components/navigation/placeholder-tab';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { COPYRIGHT_LINE, LEGAL_ROUTES } from '@/content/legal';
import { useSession } from '@/hooks/use-session';
import { useAccessPreview } from '@/lib/access-preview';
import { logout } from '@/services/auth';

/** Shown in the About section. */
const APP_VERSION = '1.0.3.31';

export default function AccountTab() {
  const state = useSession();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const session = state.status === 'signed_in' ? state.session : null;
  const preview = useAccessPreview();

  return (
    <PlaceholderTab title="Account">
      {session ? <AccountCard session={session} /> : null}

      <View className="gap-7 pt-2">
        <SecurityCard session={session} />

        <PreferencesCard />

        {/* Development builds only: see the app as another user type would. */}
        {__DEV__ ? (
          <SettingsSection title="Development">
            <SettingsLink
              label="Preview access as"
              value={preview ? preview.label : 'Your account'}
              href="/preferences/access-preview"
            />
          </SettingsSection>
        ) : null}

        <SettingsSection title="About">
          <SettingsInfo label="App Version" value={APP_VERSION} />
          <SettingsDivider />
          <SettingsLink label="Terms of Service" href={LEGAL_ROUTES.terms} />
          <SettingsDivider />
          <SettingsLink label="Privacy Policy" href={LEGAL_ROUTES.privacy} />
        </SettingsSection>
      </View>

      {/* Full width, like the lists above. Asks first; signing out clears the session and the root
          layout then shows sign-in. */}
      <Button label="Sign out" icon={ICONS.signOut} variant="danger" onPress={() => setConfirmingSignOut(true)} />

      <ConfirmDialog
        visible={confirmingSignOut}
        onClose={() => setConfirmingSignOut(false)}
        tone="danger"
        title="Sign out?"
        message="You’ll need your password to sign in again."
        confirmLabel="Sign out"
        // Not awaited: the dialog goes as the curtain closes.
        onConfirm={() => void logout()}
      />

      <Text className="text-center text-xs text-content-muted">{COPYRIGHT_LINE}</Text>
    </PlaceholderTab>
  );
}
