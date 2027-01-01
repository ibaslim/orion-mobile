import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Toggle } from '@/components/ui/toggle';
import { ICONS } from '@/constants/icons';
import type { AppIcon } from '@/types/ui';

/**
 * A titled group of settings, as in the Profile tab's Figma design: the title above one rounded card.
 * Rows inside are split by a SettingsDivider, inset by the card's padding.
 */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="px-1 text-base font-semibold leading-5 text-content">
        {title}
      </Text>
      <SettingsCard className="py-1">{children}</SettingsCard>
    </View>
  );
}

/** The card a SettingsSection draws its rows in, also used on its own (the account card). */
export function SettingsCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-2xl bg-surface px-4 ${className}`}>{children}</View>;
}

export function SettingsDivider() {
  return <View className="h-px bg-border" />;
}

/** A row's icon and name, with a line about the setting under it. */
function RowLabel({ icon, label, detail }: { icon?: AppIcon; label: string; detail?: string }) {
  return (
    <View className="flex-1 flex-row items-center gap-3">
      {icon ? <Icon icon={icon} size={20} tone="muted" /> : null}
      <View className="flex-1">
        <Text className="text-base font-medium leading-[22px] text-content">{label}</Text>
        {detail ? <Text className="text-[13px] font-medium leading-[18px] text-content-muted">{detail}</Text> : null}
      </View>
    </View>
  );
}

/** A setting that opens its own screen. `value` is the current choice, just left of the chevron. */
export function SettingsLink({
  icon,
  label,
  value,
  href,
  end = ICONS.chevronRight,
}: {
  icon?: AppIcon;
  label: string;
  value?: string;
  href: Href;
  /** In place of the chevron, such as ICONS.openExternal for a document. */
  end?: AppIcon;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      onPress={() => router.push(href)}
      className="min-h-[50px] flex-row items-center gap-3 py-2 active:opacity-60">
      <RowLabel icon={icon} label={label} />
      {value ? <Text className="text-sm font-medium text-content-muted">{value}</Text> : null}
      <Icon icon={end} size={18} tone="muted" />
    </Pressable>
  );
}

/** A read-only fact, such as the app version: laid out like a SettingsLink, without the chevron. */
export function SettingsInfo({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-[50px] flex-row items-center gap-3 py-2">
      <RowLabel label={label} />
      <Text selectable className="text-sm font-medium text-content-muted">
        {value}
      </Text>
    </View>
  );
}

/** A setting switched on or off in place. `detail` sits under the label. */
export function SettingsSwitch({
  icon,
  label,
  detail,
  value,
  onValueChange,
}: {
  icon?: AppIcon;
  label: string;
  detail?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  return (
    <View className="min-h-16 flex-row items-center gap-3 py-2">
      <RowLabel icon={icon} label={label} detail={detail} />
      <Toggle label={label} hint={detail} value={value} onValueChange={onValueChange} />
    </View>
  );
}
