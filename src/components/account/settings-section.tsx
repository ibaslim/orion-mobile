import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Toggle } from '@/components/ui/toggle';
import { ICONS } from '@/constants/icons';

/**
 * A titled group of settings, as in the Figma design (`figma_designs/Settings viewport.svg`): the title
 * above one rounded card. Rows inside are split by a SettingsDivider, inset by the card's padding.
 */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="px-0.5 text-sm font-semibold text-content-muted">
        {title}
      </Text>
      <SettingsCard>{children}</SettingsCard>
    </View>
  );
}

/** The card a SettingsSection draws its rows in, also used on its own (the account card). */
export function SettingsCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-[18px] border border-border bg-surface px-4 ${className}`}>{children}</View>;
}

export function SettingsDivider() {
  return <View className="h-px bg-border" />;
}

/** One setting: a muted label, with its value and/or action on the right. `children` sit below. */
export function SettingsRow({
  label,
  value,
  action,
  onAction,
  children,
}: {
  label: string;
  value?: string;
  action?: string;
  onAction?: () => void;
  children?: ReactNode;
}) {
  return (
    <View className="gap-3 py-3">
      <View className="min-h-8 flex-row items-center justify-between gap-4">
        <Text className="text-sm text-content-muted">{label}</Text>
        <View className="flex-1 flex-row items-center justify-end gap-3">
          {value ? <Text className="flex-shrink text-right text-sm font-medium text-content">{value}</Text> : null}
          {action ? (
            <Text
              accessibilityRole="button"
              accessibilityLabel={`${action} ${label.toLowerCase()}`}
              accessibilityState={{ disabled: !onAction }}
              onPress={onAction}
              className={`text-sm font-medium ${onAction ? 'text-primary' : 'text-content-muted'}`}>
              {action}
            </Text>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/**
 * A setting that opens its own screen. `value` sits on the same line, just left of the chevron (the
 * current choice). `detail` sits under the label instead (a line about the setting).
 */
export function SettingsLink({
  label,
  detail,
  value,
  badge,
  href,
  danger = false,
}: {
  label: string;
  detail?: string;
  value?: string;
  /** A positive status shown as a green pill left of the chevron, such as "Enabled". */
  badge?: string;
  href: Href;
  /** Shows the label in the danger colour, for a destructive setting such as deleting the account. */
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, badge ?? value].filter(Boolean).join(', ')}
      onPress={() => router.push(href)}
      className="min-h-[53px] flex-row items-center justify-between gap-4 py-3 active:opacity-60">
      <View className="flex-1 gap-0.5">
        <Text className={`text-base font-medium ${danger ? 'text-danger' : 'text-content'}`}>{label}</Text>
        {detail ? <Text className="text-sm text-content-muted">{detail}</Text> : null}
      </View>
      <View className="flex-row items-center gap-3">
        {badge ? (
          <View className="h-6 justify-center rounded-full bg-success-surface px-2.5">
            <Text className="text-sm font-medium text-success">{badge}</Text>
          </View>
        ) : null}
        {value ? <Text className="text-sm text-content-muted">{value}</Text> : null}
        <Icon icon={ICONS.chevronRight} size={16} tone="muted" />
      </View>
    </Pressable>
  );
}

/** A read-only fact, such as the app version: laid out like a SettingsLink, without the chevron. */
export function SettingsInfo({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-[53px] flex-row items-center justify-between gap-4 py-3">
      <Text className="flex-1 text-base font-medium text-content">{label}</Text>
      <Text selectable className="text-sm text-content-muted">
        {value}
      </Text>
    </View>
  );
}

/** A setting switched on or off in place. `detail` sits under the label. */
export function SettingsSwitch({
  label,
  detail,
  value,
  onValueChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  return (
    <View className="min-h-[66px] flex-row items-center justify-between gap-4 py-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-content">{label}</Text>
        {detail ? <Text className="text-sm text-content-muted">{detail}</Text> : null}
      </View>
      <Toggle label={label} hint={detail} value={value} onValueChange={onValueChange} />
    </View>
  );
}
