import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';

/** A titled group of settings in one surface. Rows inside are split by a SettingsDivider. */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text accessibilityRole="header" className="px-1 text-xs font-semibold tracking-wide text-content-muted">
        {title.toUpperCase()}
      </Text>
      <View className="rounded-2xl border border-border bg-surface px-5">{children}</View>
    </View>
  );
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
  href,
  danger = false,
}: {
  label: string;
  detail?: string;
  value?: string;
  href: Href;
  /** Shows the label in the danger colour, for a destructive setting such as deleting the account. */
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(href)}
      className="min-h-14 flex-row items-center justify-between gap-4 py-3 active:opacity-60">
      <View className="flex-1 gap-0.5">
        <Text className={`text-sm font-medium ${danger ? 'text-danger' : 'text-content'}`}>{label}</Text>
        {detail ? <Text className="text-sm text-content-muted">{detail}</Text> : null}
      </View>
      {value ? <Text className="text-sm font-medium text-content">{value}</Text> : null}
      <View className="size-6 items-center justify-center">
        <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
      </View>
    </Pressable>
  );
}

/** A read-only fact, such as the app version: laid out like a SettingsLink, without the chevron. */
export function SettingsInfo({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-14 flex-row items-center justify-between gap-4 py-3">
      <Text className="flex-1 text-sm font-medium text-content">{label}</Text>
      <Text selectable className="text-sm tabular-nums text-content-muted">
        {value}
      </Text>
    </View>
  );
}

/** A setting switched on or off in place. `status` sits on the same line, just left of the switch. */
export function SettingsSwitch({
  label,
  status,
  value,
  onValueChange,
}: {
  label: string;
  status?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  // Off track uses the muted text colour: the border and surface are too close to the card in dark mode.
  const [muted, primary, page] = useCSSVariable(['--color-content-muted', '--color-primary', '--color-page']);
  return (
    <View className="min-h-14 flex-row items-center justify-between gap-4 py-3">
      <Text className="flex-1 text-sm font-medium text-content">{label}</Text>
      {status ? <Text className="text-sm font-medium text-content">{status}</Text> : null}
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: typeof muted === 'string' ? muted : '#64748b', true: typeof primary === 'string' ? primary : '#0ea5e9' }}
        thumbColor={typeof page === 'string' ? page : '#f8fafc'}
      />
    </View>
  );
}
