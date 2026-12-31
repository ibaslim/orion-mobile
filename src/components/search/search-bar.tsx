import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, View, type TextInput as NativeTextInput } from 'react-native';

import { FieldIcon, fieldBoxClassName } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { TextInput } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { AppIcon } from '@/types/ui';

export type SearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Runs with the trimmed text when the keyboard's search key is pressed. */
  onSubmit: (query: string) => void;
  onClear: () => void;
  /** Keeps the clear button while the field is empty, e.g. while a search's results are still shown. */
  alwaysClearable?: boolean;
  placeholder?: string;
  /** What the field is for, read aloud, when it isn't the screen's only one. */
  label?: string;
  icon?: AppIcon;
  /** Lets the search key submit an empty field (e.g. to search by filters alone). */
  allowEmpty?: boolean;
  /** Whether the field has focus, e.g. to show suggestions only while typing. */
  onFocusChange?: (focused: boolean) => void;
  /** A page-coloured box without a border, for a bar on a surface (the Search tab's header). */
  plain?: boolean;
  /** The field itself, e.g. to focus it. */
  inputRef?: Ref<ComponentRef<typeof NativeTextInput>>;
};

/** The field's box with a search icon, the keyboard's search key, and a clear button while there is text. */
export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
  alwaysClearable = false,
  placeholder = 'Search',
  label = 'Search',
  icon = ICONS.search,
  allowEmpty = false,
  onFocusChange,
  plain = false,
  inputRef,
}: SearchBarProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View className={plain ? 'min-h-11 flex-row items-center gap-2.5 rounded-xl bg-page px-3.5' : fieldBoxClassName({ focused })}>
      <FieldIcon icon={icon} focused={focused} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={() => {
          const query = value.trim();
          if (query || allowEmpty) onSubmit(query);
        }}
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        accessibilityLabel={label}
        placeholder={placeholder}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColorClassName="accent-content-muted"
        cursorColorClassName="accent-primary"
        selectionColorClassName="accent-primary"
        className={`flex-1 px-0 text-base text-content ${plain ? 'min-h-11 py-0' : 'min-h-12'}`}
      />
      {value || alwaysClearable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Clear ${label.toLowerCase()}`}
          hitSlop={8}
          onPress={onClear}
          className="-mr-1 size-8 items-center justify-center active:opacity-60">
          <Icon icon={ICONS.close} size={20} tone="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}
