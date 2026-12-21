/**
 * A one-time code shown as one box per digit (use with useApiForm):
 *
 *   <FormOtpField control={form.control} name="code" label="Authentication code" />
 *
 * One hidden input does the typing, so the keyboard and one-time-code autofill work as they do for
 * a normal field. The boxes only display its value. The input is invisible, so the system's
 * long-press Paste menu doesn't show reliably: the Paste button below the boxes reads the clipboard.
 */
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { FieldError } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Text, TextInput } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { toast } from '@/services/toast';

export type FormOtpFieldProps<T extends FieldValues> = {
  // `any` for the context and parsed-output types, as the other form fields use.
  control: Control<T, any, any>;
  name: FieldPath<T>;
  label?: string;
  /** Number of digits. */
  length?: number;
};

export function FormOtpField<T extends FieldValues>({ control, name, label, length = 6 }: FormOtpFieldProps<T>) {
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name });
  const [focused, setFocused] = useState(false);

  const code: string = typeof value === 'string' ? value : '';
  const error = fieldState.error?.message;
  // The box that takes the next digit; once the code is full, the last box stays highlighted.
  const cursor = Math.min(code.length, length - 1);

  // Takes the digits from the clipboard, so "123 456" or "123-456" paste as well.
  const paste = async () => {
    let text = '';
    try {
      text = await Clipboard.getStringAsync();
    } catch {
      // Unreadable clipboard: handled as empty below.
    }
    const digits = text.replace(/\D/g, '');
    if (digits.length !== length) {
      toast.warning(`Copy the ${length}-digit code from your authenticator app first`);
      return;
    }
    onChange(digits);
  };

  return (
    <View className="gap-3">
      {label ? <Text className="text-sm font-semibold text-field-label">{label}</Text> : null}

      <View className="flex-row gap-2.5">
        {Array.from({ length }, (_, index) => {
          const highlighted = focused && index === cursor;
          const border = error ? 'border-field-error' : highlighted ? 'border-primary' : 'border-field-border';
          return (
            <View
              key={index}
              className={`h-14 flex-1 items-center justify-center rounded-xl border bg-field ${border}`}>
              <Text
                className={`text-2xl font-bold ${error ? 'text-field-error' : 'text-content'}`}>
                {code[index] ?? ''}
              </Text>
            </View>
          );
        })}

        {/* Covers the boxes, so a tap anywhere on them opens the keyboard. */}
        <TextInput
          ref={ref}
          value={code}
          onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur();
          }}
          accessibilityLabel={label ?? `${length}-digit code`}
          keyboardType="number-pad"
          inputMode="numeric"
          // No maxLength: it would cut "123 456" to "123 45" before onChangeText keeps the digits.
          autoFocus
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          // Opacity, not a transparent colour: Android still draws the typed digits in that colour.
          style={[StyleSheet.absoluteFill, { opacity: 0 }]}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Paste code"
        hitSlop={8}
        onPress={() => void paste()}
        className="flex-row items-center gap-2 self-end rounded-lg px-2 py-1 active:bg-surface-muted">
        <Icon icon={ICONS.copy} size={16} tone="primary" />
        {/* The link colour of Button: sky-500 text is too light on a light background. */}
        <Text className="text-sm font-bold text-sky-700 dark:text-sky-400">Paste code</Text>
      </Pressable>

      {error ? <FieldError message={error} /> : null}
    </View>
  );
}
