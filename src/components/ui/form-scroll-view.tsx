import type { Ref } from 'react';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewProps,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

// Space kept between the keyboard and the focused field, so its label and error stay visible too.
const KEYBOARD_GAP = 32;

export type FormScrollViewProps = KeyboardAwareScrollViewProps & {
  /** E.g. to scroll back to the top with `scrollTo({ y: 0 })`. */
  ref?: Ref<KeyboardAwareScrollViewRef>;
};

/**
 * Scroll view for screens with inputs. When a field is focused it scrolls it above the keyboard,
 * on iOS and on edge-to-edge Android, where the window no longer resizes for the keyboard.
 * Needs the KeyboardProvider in src/app/_layout.tsx.
 */
export function FormScrollView({ children, ref, ...props }: FormScrollViewProps) {
  return (
    <KeyboardAwareScrollView
      ref={ref}
      bottomOffset={KEYBOARD_GAP}
      // Closing the keyboard leaves the scroll where it is.
      disableScrollOnKeyboardHide
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      {...props}>
      {children}
    </KeyboardAwareScrollView>
  );
}
