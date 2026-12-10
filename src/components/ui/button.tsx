import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Icon, type IconTone } from '@/components/ui/icon';
import type { SymbolIcon } from '@/types/ui';

/** `danger`: a destructive action, e.g. turning off 2FA. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'link';

const surfaces: Record<ButtonVariant, string> = {
  primary: 'bg-primary active:opacity-80',
  danger: 'bg-danger active:opacity-80',
  secondary: 'border border-field-border bg-field active:bg-surface-muted',
  link: 'px-2 active:opacity-60',
};

// Primary text is dark on the sky accent, which keeps contrast in both themes.
const texts: Record<ButtonVariant, string> = {
  primary: 'font-semibold text-slate-950',
  danger: 'font-semibold text-on-danger',
  secondary: 'font-medium text-content',
  link: 'font-medium text-sky-700 dark:text-sky-400',
};

// The spinner takes the same colour as the label, so it reads on every variant.
const spinnerTones: Record<ButtonVariant, string> = {
  primary: '--color-slate-950',
  danger: '--color-on-danger',
  secondary: '--color-content',
  link: '--color-primary',
};

// Icons take the label's colour too.
const iconTones: Record<ButtonVariant, IconTone> = {
  primary: 'onPrimary',
  danger: 'onDanger',
  secondary: 'default',
  link: 'primary',
};

export type ButtonProps = {
  label: string;
  /** Shown before the label, e.g. ICONS.signOut. The spinner takes its place while loading. */
  icon?: SymbolIcon;
  /** Without a handler the button is shown disabled, e.g. for an action that is not wired yet. */
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner beside the label and blocks presses, e.g. while a request runs. */
  loading?: boolean;
};

export function Button({ label, icon, onPress, variant = 'primary', disabled, loading = false }: ButtonProps) {
  const spinnerColor = useCSSVariable(spinnerTones[variant]);
  const inactive = disabled || loading || !onPress;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      className={`min-h-12 items-center justify-center rounded-xl ${surfaces[variant]} ${inactive && !loading ? 'opacity-60' : ''}`}>
      <View className="flex-row items-center gap-2">
        {loading ? (
          <ActivityIndicator size="small" color={typeof spinnerColor === 'string' ? spinnerColor : undefined} />
        ) : icon ? (
          <Icon icon={icon} size={18} tone={iconTones[variant]} />
        ) : null}
        <Text className={`text-base ${texts[variant]}`}>{label}</Text>
      </View>
    </Pressable>
  );
}
