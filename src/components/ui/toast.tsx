import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { ToastVariant } from '@/types/ui';

const textColors: Record<ToastVariant, string> = {
  success: 'text-toast-success',
  warning: 'text-toast-warning',
  failure: 'text-toast-failure',
};

export type ToastProps = {
  message: string;
  variant?: ToastVariant;
  /** Set to false for text that keeps changing (a countdown), so a screen reader doesn't read out every change. */
  announce?: boolean;
};

/** A small tooltip-style pill (light in light mode, dark in dark mode), sized to its text; the text colour shows success, warning or failure. */
export function Toast({ message, variant = 'failure', announce = true }: ToastProps) {
  return (
    <View
      className="max-w-[88%] self-center rounded-md border border-field-border bg-toast px-3 py-2 shadow-md"
      accessibilityRole={variant === 'success' || !announce ? undefined : 'alert'}
      accessibilityLiveRegion={announce ? 'polite' : 'none'}>
      <Text className={`text-[13px] font-medium ${textColors[variant]}`}>{message}</Text>
    </View>
  );
}
