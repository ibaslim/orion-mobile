import { Redirect } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { SettingsDivider, SettingsSection } from '@/components/account/settings-section';
import { SubScreen } from '@/components/navigation/sub-screen';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ACCESS_PRESETS, type AccessPreset } from '@/constants/access-presets';
import { ICONS } from '@/constants/icons';
import { setAccessPreview, useAccessPreview } from '@/lib/access-preview';

function PresetRow({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}. ${detail}`}
      onPress={onPress}
      className="min-h-14 flex-row items-center justify-between gap-4 py-3 active:opacity-60">
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-medium text-content">{label}</Text>
        <Text className="text-sm text-content-muted">{detail}</Text>
      </View>
      <View className="size-6 items-center justify-center">
        {selected ? <Icon icon={ICONS.tick} size={18} tone="primary" /> : null}
      </View>
    </Pressable>
  );
}

/**
 * Development builds only: shows the app as another user type would see it, to check every lock and
 * message on one device. A release build never opens it (and Account doesn't link to it there).
 */
export default function AccessPreviewScreen() {
  const preview = useAccessPreview();
  if (!__DEV__) return <Redirect href="/account" />;

  const choose = (preset: AccessPreset | null) => setAccessPreview(preset);

  return (
    <SubScreen title="Preview access">
      <View className="gap-6">
        <Text className="text-sm leading-5 text-content-muted">
          Menus, locks and messages follow the user type you pick. The server still answers as your own
          account, so a search or module that opens may still be refused by it. Reloading the app or signing
          out ends the preview. Development builds only.
        </Text>
        <SettingsSection title="Preview as">
          <PresetRow
            label="Your account"
            detail="No preview"
            selected={preview === null}
            onPress={() => choose(null)}
          />
          {ACCESS_PRESETS.map((preset) => (
            <Fragment key={preset.id}>
              <SettingsDivider />
              <PresetRow
                label={preset.label}
                detail={preset.detail}
                selected={preview?.id === preset.id}
                onPress={() => choose(preset)}
              />
            </Fragment>
          ))}
        </SettingsSection>
      </View>
    </SubScreen>
  );
}
