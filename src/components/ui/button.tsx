import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export type ButtonVariant = 'primary' | 'secondary' | 'link';

const surfaces: Record<ButtonVariant, string> = {
  primary: 'bg-primary active:opacity-80',
  secondary: 'border border-field-border bg-field active:bg-surface-muted',
  link: 'px-2 active:opacity-60',
};

// Primary text is dark on the sky accent, which keeps contrast in both themes.
const texts: Record<ButtonVariant, string> = {
  primary: 'font-semibold text-slate-950',
  secondary: 'font-medium text-content',
  link: 'font-medium text-sky-700 dark:text-sky-400',
};

// The spinner takes the same colour as the label, so it reads on every variant.
const spinnerTones: Record<ButtonVariant, string> = {
  primary: '--color-slate-950',
  secondary: '--color-content',
  link: '--color-primary',
};

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner beside the label and blocks presses, e.g. while a request runs. */
  loading?: boolean;
};

export function Button({ label, onPress, variant = 'primary', disabled, loading = false }: ButtonProps) {
  const spinnerColor = useCSSVariable(spinnerTones[variant]);
  const inactive = disabled || loading;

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
        ) : null}
        <Text className={`text-base ${texts[variant]}`}>{label}</Text>
      </View>
    </Pressable>
  );
}
