import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { FieldMeta, AppIcon } from '@/types/ui';

export type FieldBoxState = { focused?: boolean; error?: string; disabled?: boolean };

/** Classes for a field's box. Every field type uses this, so a form reads as one even column. */
export function fieldBoxClassName({ focused, error, disabled }: FieldBoxState) {
  const border = error ? 'border-field-error' : focused ? 'border-primary' : 'border-field-border';
  const background = disabled ? 'bg-surface-muted opacity-60' : 'bg-field';
  return `min-h-12 flex-row items-center gap-3 rounded-xl border px-4 ${border} ${background}`;
}

/** Icon at the start of a field box. Takes the accent colour while the field is focused. */
export function FieldIcon({ icon, focused, error }: FieldBoxState & { icon: AppIcon }) {
  return <Icon icon={icon} size={20} tone={error ? 'danger' : focused ? 'primary' : 'field'} />;
}

/** The error line under a field: the icon and the message, in the danger colour. */
export function FieldError({ message }: { message: string }) {
  return (
    <Appear from={-4} className="flex-row gap-1.5" accessibilityLiveRegion="polite">
      <View className="pt-px">
        <Icon icon={ICONS.error} size={15} tone="danger" />
      </View>
      <Text className="flex-1 text-[13px] text-field-error">{message}</Text>
    </Appear>
  );
}

export type FieldFrameProps = Omit<FieldMeta, 'disabled'> & { children: ReactNode };

/** Label above the field, hint or error below it. */
export function FieldFrame({ label, hideLabel, hint, error, optional, children }: FieldFrameProps) {
  return (
    <View className="gap-2">
      {hideLabel ? null : (
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className="text-sm font-semibold text-field-label">{label}</Text>
          {optional ? <Text className="text-xs text-content-muted">Optional</Text> : null}
        </View>
      )}
      {children}
      {error ? (
        <FieldError message={error} />
      ) : hint ? (
        <Text className="text-[13px] text-content-muted">{hint}</Text>
      ) : null}
    </View>
  );
}
