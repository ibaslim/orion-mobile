import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Text, TextInput } from '@/components/ui/text';
import { toast } from '@/services/toast';

type PasteFormProps = {
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  /** What to keep of a pasted text. */
  tidyPaste?: (text: string) => string;
  /** Why the text can't be checked. */
  problem?: string;
  maxLength?: number;
  /** Source text, such as headers: in mono, without the keyboard's help. */
  code?: boolean;
  /** The button's text, such as "Analyze". */
  action: string;
  checking: boolean;
  onSubmit: () => void;
};

/** A box for a long text and the button that checks it, from Text Analysis's Figma design. Goes on the page's colour. */
export function PasteForm({
  label,
  hint,
  placeholder,
  value,
  onChange,
  tidyPaste,
  problem,
  maxLength,
  code = false,
  action,
  checking,
  onSubmit,
}: PasteFormProps) {
  const [focused, setFocused] = useState(false);
  const paste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) onChange(tidyPaste ? tidyPaste(text) : text);
      else toast.failure('Nothing to paste');
    } catch {
      toast.failure('Couldn’t paste');
    }
  };
  const border = problem ? 'border-field-error' : focused ? 'border-primary' : 'border-surface';
  return (
    <View className="gap-2.5">
      <View className="gap-1.5">
        <View className="flex-row items-center justify-between gap-3 px-1">
          <Text className="text-sm font-semibold text-content">{label}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={14}
            onPress={() => (value ? onChange('') : void paste())}
            className="active:opacity-60">
            <Text className="text-sm font-semibold text-primary">{value ? 'Clear' : 'Paste'}</Text>
          </Pressable>
        </View>
        <TextInput
          multiline
          textAlignVertical="top"
          accessibilityLabel={label}
          accessibilityHint={problem ?? hint}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          maxLength={maxLength}
          autoCapitalize={code ? 'none' : 'sentences'}
          autoCorrect={false}
          spellCheck={false}
          placeholderTextColorClassName="accent-content-muted"
          cursorColorClassName="accent-primary"
          selectionColorClassName="accent-primary"
          className={`max-h-52 min-h-[72px] rounded-[14px] border bg-surface px-[15px] py-[13px] text-content ${border} ${
            code ? 'font-mono text-xs leading-5' : 'text-base leading-[22px]'
          }`}
        />
      </View>
      {problem ? (
        <FieldError message={problem} />
      ) : (
        <Text className="text-sm leading-5 text-content-muted">{hint}</Text>
      )}
      <Button
        panel
        tall
        label={action}
        onPress={() => {
          Keyboard.dismiss();
          onSubmit();
        }}
        disabled={!value.trim()}
        loading={checking}
      />
    </View>
  );
}
