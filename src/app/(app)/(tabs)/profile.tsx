import { router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountCard } from '@/components/account/account-card';
import { PreferencesCard } from '@/components/account/preferences-card';
import { SecurityCard } from '@/components/account/security-card';
import { SettingsDivider, SettingsInfo, SettingsLink, SettingsSection } from '@/components/account/settings-section';
import { ScreenTitle } from '@/components/navigation/screen-title';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ICONS } from '@/constants/icons';
import { ACCOUNT_DELETION_ROLES } from '@/constants/roles';
import { LEGAL_ROUTES } from '@/content/legal';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';
import { useSession } from '@/hooks/use-session';
import { useAccessPreview } from '@/lib/access-preview';
import { logout } from '@/services/auth';

/** Shown in the About section. */
const APP_VERSION = '1.0.3.31';

/** The Profile tab, from the Figma design: the account, then cards of settings, signing out and deleting the account. */
export default function ProfileTab() {
  const state = useSession();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const session = state.status === 'signed_in' ? state.session : null;
  const preview = useAccessPreview();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  // Only the roles that may delete their own account (spec §3.9).
  const canDelete = session !== null && ACCOUNT_DELETION_ROLES.includes(session.role);
  useLowerCurtain();

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <View className="min-h-14 flex-row items-center px-4">
        <ScreenTitle>Profile</ScreenTitle>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: tabBarHeight + 24 }}>
        <View className="gap-[22px]">
          {session ? <AccountCard session={session} /> : null}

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
            <SettingsInfo label="App version" value={APP_VERSION} />
            <SettingsDivider />
            <SettingsLink label="Terms of Service" href={LEGAL_ROUTES.terms} end={ICONS.openExternal} />
            <SettingsDivider />
            <SettingsLink label="Privacy Policy" href={LEGAL_ROUTES.privacy} end={ICONS.openExternal} />
          </SettingsSection>
        </View>

        {/* Signing out asks first; it clears the session and the root layout then shows sign-in. */}
        <View className="gap-2.5 pt-2.5">
          <Button
            panel
            tall
            label="Sign out"
            icon={ICONS.signOut}
            variant="secondary"
            onPress={() => setConfirmingSignOut(true)}
          />
          {canDelete ? (
            <Button
              panel
              tall
              label="Delete account"
              variant="dangerOutline"
              onPress={() => router.push('/security/delete-account')}
            />
          ) : null}
        </View>
      </ScrollView>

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
    </View>
  );
}
