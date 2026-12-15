import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { LICENSE_LABELS } from '@/components/account/account-card';
import { SettingsDivider, SettingsSection } from '@/components/account/settings-section';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { MODULES, type IntelligenceModule } from '@/constants/modules';
import type { LicenseName } from '@/types/auth';
import { isUnlocked, licenseThatUnlocks } from '@/utils/licenses';

const ROW = 'min-h-12 flex-row items-center gap-3 py-3';

function ModuleRow({ module, licenses }: { module: IntelligenceModule; licenses: readonly LicenseName[] }) {
  const { title, icon, requires, href } = module;
  const unlocked = isUnlocked(licenses, requires);
  const license = LICENSE_LABELS[licenseThatUnlocks(requires)];
  const content = (
    <>
      <Icon icon={icon} size={18} tone={unlocked ? 'default' : 'muted'} />
      <Text className={`flex-1 text-sm font-medium ${unlocked ? 'text-content' : 'text-content-muted'}`}>{title}</Text>
      {unlocked ? null : (
        <View className="flex-row items-center gap-1.5">
          <Icon icon={ICONS.locked} size={13} tone="muted" />
          <Text className="text-xs text-content-muted">{license}</Text>
        </View>
      )}
    </>
  );

  if (unlocked && href) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={() => router.push(href)}
        className={`${ROW} active:opacity-60`}>
        {content}
        <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={unlocked ? title : `${title}, needs ${license}`} className={ROW}>
      {content}
    </View>
  );
}

/**
 * The intelligence modules and whether the user's licences include each (spec §5.2, §6.1). Search
 * covers every included module; locked ones name the licence that adds them. A module whose
 * screen is built opens it, marked with a chevron.
 */
export function ModuleList({ licenses }: { licenses: readonly LicenseName[] }) {
  return (
    <SettingsSection title="Modules">
      {MODULES.map((module, index) => {
        return (
          <View key={module.title}>
            {index > 0 ? <SettingsDivider /> : null}
            <ModuleRow module={module} licenses={licenses} />
          </View>
        );
      })}
    </SettingsSection>
  );
}
