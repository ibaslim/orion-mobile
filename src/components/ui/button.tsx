import { ActivityIndicator, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { Icon, type IconTone } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { EASE_OUT, QUICK_MS } from '@/constants/motion';
import type { AppIcon } from '@/types/ui';

/** `danger`: a destructive action, e.g. deleting the account. `dangerOutline`: a quieter one, e.g. signing out. */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'dangerOutline' | 'link';

const surfaces: Record<ButtonVariant, string> = {
  primary: 'bg-primary active:opacity-80',
  danger: 'bg-danger active:opacity-80',
  dangerOutline: 'border border-field-border bg-field active:bg-surface-muted',
  secondary: 'border border-field-border bg-field active:bg-surface-muted',
  link: 'px-2 active:opacity-60',
};

// `on-primary` is white on the light theme's blue and dark on the dark theme's paler one.
const texts: Record<ButtonVariant, string> = {
  primary: 'font-bold text-on-primary',
  danger: 'font-semibold text-on-danger',
  dangerOutline: 'font-bold text-danger',
  secondary: 'font-medium text-content',
  link: 'font-bold text-sky-700 dark:text-sky-400',
};

// The spinner takes the same colour as the label, so it reads on every variant.
const spinnerTones: Record<ButtonVariant, string> = {
  primary: '--color-on-primary',
  danger: '--color-on-danger',
  dangerOutline: '--color-danger',
  secondary: '--color-content',
  link: '--color-primary',
};

// Icons take the label's colour too.
const iconTones: Record<ButtonVariant, IconTone> = {
  primary: 'onPrimary',
  danger: 'onDanger',
  dangerOutline: 'danger',
  secondary: 'default',
  link: 'primary',
};

export type ButtonProps = {
  label: string;
  /** Shown before the label, e.g. ICONS.signOut. The spinner takes its place while loading. */
  icon?: AppIcon;
  /** Without a handler the button is shown disabled, e.g. for an action that is not wired yet. */
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner beside the label and blocks presses, e.g. while a request runs. */
  loading?: boolean;
  /** On the page's colour, as the filters' and Profile's designs draw them: rounder, and the outlined ones plain white. */
  panel?: boolean;
  /** A screen's main action, as the scanners' design draws it: a little taller. */
  tall?: boolean;
};

export function Button({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled,
  loading = false,
  panel = false,
  tall = false,
}: ButtonProps) {
  const spinnerColor = useCSSVariable(spinnerTones[variant]);
  const surface = panel && (variant === 'secondary' || variant === 'dangerOutline') ? 'bg-surface active:bg-surface-muted' : surfaces[variant];
  const text = panel ? texts[variant].replace(/font-\w+/, 'font-semibold') : texts[variant];
  const inactive = disabled || loading || !onPress;

  // It gives a little under the finger.
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const press = (to: number) => {
    if (!reduceMotion) pressed.set(withTiming(to, { duration: to ? QUICK_MS / 2 : QUICK_MS, easing: EASE_OUT }));
  };
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.get() * 0.03 }] }));

  return (
    <Animated.View style={motion}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        onPressIn={() => press(1)}
        onPressOut={() => press(0)}
        className={`${tall ? 'min-h-[52px]' : 'min-h-12'} items-center justify-center ${panel ? 'rounded-[14px]' : 'rounded-xl'} ${surface} ${inactive && !loading ? 'opacity-60' : ''}`}>
        <View className="flex-row items-center gap-2">
          {loading ? (
            <ActivityIndicator size="small" color={typeof spinnerColor === 'string' ? spinnerColor : undefined} />
          ) : icon ? (
            <Icon icon={icon} size={tall ? 20 : 18} tone={panel && variant === 'secondary' ? 'muted' : iconTones[variant]} />
          ) : null}
          <Text className={`${variant === 'link' ? 'text-sm' : 'text-base'} ${text}`}>{label}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}
