import type { LucideIcon } from 'lucide-react-native';

/** A Lucide icon, e.g. ICONS.mail. Draw it with <Icon>, which gives it a theme colour. */
export type AppIcon = LucideIcon;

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
