import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View, type TextInputProps } from 'react-native';

import { FieldFrame, FieldIcon, fieldBoxClassName } from '@/components/ui/field';
import { TextInput } from '@/components/ui/text';
import type { FieldMeta, AppIcon } from '@/types/ui';

export type TextFieldProps = Omit<TextInputProps, 'editable'> &
  FieldMeta & {
    ref?: Ref<ComponentRef<typeof TextInput>>;
    /** Icon at the start of the field, e.g. ICONS.mail for an email field. */
    icon?: AppIcon;
    /** Shown inside the box after the text, e.g. a button. */
    trailing?: ReactNode;
  };

export function TextField({
  label,
  hideLabel,
  hint,
  error,
  optional,
  disabled,
  icon,
  trailing,
  multiline,
  className,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const state = { focused, error, disabled };

  return (
    <FieldFrame label={label} hideLabel={hideLabel} hint={hint} error={error} optional={optional}>
      <View className={`${fieldBoxClassName(state)} ${multiline ? 'items-start' : ''}`}>
        {icon ? (
          <View className={multiline ? 'pt-3.5' : ''}>
            <FieldIcon icon={icon} {...state} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          editable={!disabled}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          accessibilityState={{ disabled }}
          placeholderTextColorClassName="accent-content-muted"
          cursorColorClassName="accent-primary"
          selectionColorClassName="accent-primary"
          // px-0: Android pads a text input on both sides, which doubled the gap after the icon.
          className={`flex-1 px-0 text-base font-medium text-content ${multiline ? 'min-h-24 py-3' : 'min-h-12'} ${className ?? ''}`}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...rest}
        />
        {trailing}
      </View>
    </FieldFrame>
  );
}
