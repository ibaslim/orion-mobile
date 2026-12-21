import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FieldIcon, fieldBoxClassName } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { TextInput } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

type SearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Runs with the trimmed text when the keyboard's search key is pressed. */
  onSubmit: (query: string) => void;
  onClear: () => void;
  /** Keeps the clear button while the field is empty, e.g. while a search's results are still shown. */
  alwaysClearable?: boolean;
  placeholder?: string;
  /** Lets the search key submit an empty field (e.g. to search by filters alone). */
  allowEmpty?: boolean;
  /** Whether the field has focus, e.g. to show suggestions only while typing. */
  onFocusChange?: (focused: boolean) => void;
};

/** The field's box with a search icon, the keyboard's search key, and a clear button while there is text. */
export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
  alwaysClearable = false,
  placeholder = 'Search',
  allowEmpty = false,
  onFocusChange,
}: SearchBarProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View className={fieldBoxClassName({ focused })}>
      <FieldIcon icon={ICONS.search} focused={focused} />
      <TextInput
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
        accessibilityLabel="Search"
        placeholder={placeholder}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColorClassName="accent-content-muted"
        cursorColorClassName="accent-primary"
        selectionColorClassName="accent-primary"
        className="min-h-12 flex-1 px-0 text-base text-content"
      />
      {value || alwaysClearable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          onPress={onClear}
          className="-mr-1 size-8 items-center justify-center rounded-full active:bg-surface-muted">
          <Icon icon={ICONS.clear} size={18} tone="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}
