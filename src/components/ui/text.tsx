import { createContext, useContext, type ComponentRef, type Ref } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps as NativeTextInputProps,
  type TextProps as NativeTextProps,
} from 'react-native';

/**
 * Text and TextInput in the app's font (`--font-sans`). Use these, not React Native's, which fall
 * back to the system font. `font-medium`, `font-semibold`, `font-bold` and `font-mono` work as usual.
 */

/** True inside another Text, whose font a nested one inherits: a run inside mono text stays mono. */
const Nested = createContext(false);

const withFont = (className?: string) =>
  className?.includes('font-mono') ? className : `font-sans ${className ?? ''}`;

export type TextProps = NativeTextProps & { ref?: Ref<ComponentRef<typeof NativeText>> };

export function Text({ className, ...rest }: TextProps) {
  const nested = useContext(Nested);
  const text = <NativeText {...rest} className={nested ? className : withFont(className)} />;
  return nested ? text : <Nested value={true}>{text}</Nested>;
}

export type TextInputProps = NativeTextInputProps & { ref?: Ref<ComponentRef<typeof NativeTextInput>> };

export function TextInput({ className, ...rest }: TextInputProps) {
  return <NativeTextInput {...rest} className={withFont(className)} />;
}
