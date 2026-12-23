import { useEffect, useState } from 'react';
import { useUniwind } from 'uniwind';

import { SettingsDivider, SettingsLink, SettingsSection, SettingsSwitch } from '@/components/account/settings-section';
import { SETTING_KEYS } from '@/constants/storage-keys';
import { readSetting, writeSetting } from '@/lib/storage';

/** The current theme, as the name shown to the user. */
function useThemeName(): string {
  const { theme, hasAdaptiveThemes } = useUniwind();
  if (hasAdaptiveThemes) return 'System';
  return theme === 'dark' ? 'Dark Mode' : 'Light Mode';
}

/**
 * Theme opens its screen. Profile visibility is a switch kept on this device until the server has an
 * endpoint for it.
 */
export function PreferencesCard() {
  const themeName = useThemeName();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    void readSetting<boolean>(SETTING_KEYS.profileVisible).then((saved) => {
      if (typeof saved === 'boolean') setVisible(saved);
    });
  }, []);

  const changeVisibility = (next: boolean) => {
    setVisible(next);
    void writeSetting(SETTING_KEYS.profileVisible, next);
  };

  return (
    <SettingsSection title="Preferences">
      <SettingsLink label="Theme" value={themeName} href="/preferences/theme" />
      <SettingsDivider />
      <SettingsSwitch
        label="Profile Visibility"
        detail={visible ? 'Visible to other users' : 'Hidden from other users'}
        value={visible}
        onValueChange={changeVisibility}
      />
    </SettingsSection>
  );
}
