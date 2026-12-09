import type { ThemePreference } from '@/types/theme';

/** Same default as the GuardGo app and the web app. */
export const DEFAULT_THEME: ThemePreference = 'dark';

export const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];
