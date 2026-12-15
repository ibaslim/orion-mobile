import { Keyboard, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import type { ExploitLookup } from '@/constants/module-filters';
import { ICONS } from '@/constants/icons';
import { useFieldSuggestions } from '@/hooks/use-field-suggestions';

/**
 * A filter whose values come from the server (the web's searchable dropdown): type to find one, tap
 * to use it. What is typed is used as it is when nothing is tapped, so the filter still works when
 * the suggestions can't load.
 */
export function LookupField({
  field,
  label,
  placeholder,
  capitals = false,
  value,
  open,
  onFocus,
  onDone,
  onChange,
}: {
  field: ExploitLookup;
  label: string;
  placeholder: string;
  /** The values are ids in capitals (CVE, CWE). */
  capitals?: boolean;
  value: string;
  /** Whether this field's suggestions are showing: one field at a time. */
  open: boolean;
  onFocus: () => void;
  onDone: () => void;
  onChange: (value: string) => void;
}) {
  const suggestions = useFieldSuggestions(field, value, open).filter((item) => item !== value.trim());

  return (
    <View className="gap-2">
      <TextField
        label={label}
        hideLabel
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        autoCapitalize={capitals ? 'characters' : 'none'}
        autoCorrect={false}
        returnKeyType="done"
        onFocus={onFocus}
        onSubmitEditing={onDone}
        trailing={
          value ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${label}`}
              hitSlop={12}
              onPress={() => onChange('')}
              className="active:opacity-60">
              <Icon icon={ICONS.close} size={18} tone="muted" />
            </Pressable>
          ) : null
        }
      />
      {suggestions.length > 0 ? (
        <View
          accessibilityLabel={`${label} suggestions`}
          className="overflow-hidden rounded-xl border border-border bg-surface">
          {suggestions.map((item, index) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityLabel={`Use ${item}`}
              onPress={() => {
                onChange(item);
                Keyboard.dismiss();
                onDone();
              }}
              className={`min-h-11 justify-center px-3.5 py-2 active:bg-surface-muted ${index > 0 ? 'border-t border-border' : ''}`}>
              <Text numberOfLines={1} className="text-[15px] text-content">
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
