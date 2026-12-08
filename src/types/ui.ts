import type { AndroidSymbol } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

/** An icon as an SF Symbol (iOS) and a Material Symbol (Android, web). */
export type SymbolIcon = { sf: SFSymbol; md: AndroidSymbol };

/** Label, hint and error shown around every form field. */
export type FieldMeta = {
  label: string;
  /** Help text under the field. Hidden while there is an error. */
  hint?: string;
  error?: string;
  /** Leaves the label off the field, for fields grouped under one label. It is still read aloud. */
  hideLabel?: boolean;
  /** Adds "Optional" next to the label. Fields are required by default. */
  optional?: boolean;
  disabled?: boolean;
};

export type ToastVariant = 'success' | 'warning' | 'failure';

export type ToastMessage = { id: number; variant: ToastVariant; message: string };
