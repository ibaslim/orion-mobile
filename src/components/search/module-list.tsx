import { Text, View } from 'react-native';

import { LICENSE_LABELS } from '@/components/account/account-card';
import { SettingsDivider, SettingsSection } from '@/components/account/settings-section';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { MODULES } from '@/constants/modules';
import type { LicenseName } from '@/types/auth';
import { isUnlocked, licenseThatUnlocks } from '@/utils/licenses';

/**
 * The intelligence modules and whether the user's licences include each (spec §5.2, §6.1). Search
 * covers every included module; locked ones name the licence that adds them. The modules' own
 * screens come in later phases.
 */
export function ModuleList({ licenses }: { licenses: readonly LicenseName[] }) {
  return (
    <SettingsSection title="Modules">
      {MODULES.map((module, index) => {
        const unlocked = isUnlocked(licenses, module.requires);
        return (
          <View key={module.title}>
            {index > 0 ? <SettingsDivider /> : null}
            <View
              accessible
              accessibilityLabel={
                unlocked ? module.title : `${module.title}, needs ${LICENSE_LABELS[licenseThatUnlocks(module.requires)]}`
              }
              className="min-h-12 flex-row items-center gap-3 py-3">
              <Icon icon={module.icon} size={18} tone={unlocked ? 'default' : 'muted'} />
              <Text className={`flex-1 text-sm font-medium ${unlocked ? 'text-content' : 'text-content-muted'}`}>
                {module.title}
              </Text>
              {unlocked ? null : (
                <View className="flex-row items-center gap-1.5">
                  <Icon icon={ICONS.locked} size={13} tone="muted" />
                  <Text className="text-xs text-content-muted">{LICENSE_LABELS[licenseThatUnlocks(module.requires)]}</Text>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </SettingsSection>
  );
}
