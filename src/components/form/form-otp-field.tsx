/**
 * A one-time code shown as one box per digit (use with useApiForm):
 *
 *   <FormOtpField control={form.control} name="code" label="Authentication code" />
 *
 * One hidden input does the typing, so the keyboard, paste and one-time-code autofill all work as
 * they do for a normal field. The boxes only display its value.
 */
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { FieldError } from '@/components/ui/field';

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

  return (
    <View className="gap-3">
      <Text className="px-0.5 text-[13px] font-bold text-field-label">{label}</Text>

      <View className="flex-row gap-2.5">
        {Array.from({ length }, (_, index) => {
          const highlighted = focused && index === cursor;
          const border = error ? 'border-field-error' : highlighted ? 'border-primary' : 'border-field-border';
          return (
            <View
              key={index}
              className={`h-14 flex-1 items-center justify-center rounded-xl border bg-field ${border}`}>
              <Text
                className={`text-2xl font-semibold tabular-nums ${error ? 'text-field-error' : 'text-content'}`}>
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
          accessibilityLabel={label}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={length}
          autoFocus
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          caretHidden
          contextMenuHidden
          // Opacity, not a transparent colour: Android still draws the typed digits in that colour.
          style={[StyleSheet.absoluteFill, { opacity: 0 }]}
        />
      </View>

      {error ? <FieldError message={error} /> : null}
    </View>
  );
}
