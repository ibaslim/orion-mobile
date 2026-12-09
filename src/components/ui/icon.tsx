import { SymbolView } from 'expo-symbols';
import { useCSSVariable } from 'uniwind';

import type { SymbolIcon } from '@/types/ui';

const tones = {
  default: '--color-content',
  muted: '--color-content-muted',
  primary: '--color-primary',
  danger: '--color-field-error',
  field: '--color-field-icon',
  /** For an icon on the primary colour, e.g. the selected theme. */
  onPrimary: '--color-on-primary',
} as const;

export type IconTone = keyof typeof tones;

export type IconProps = {
  icon: SymbolIcon;
  size?: number;
  tone?: IconTone;
};

/** SF Symbol on iOS, Material Symbol on Android and web, in a theme colour. */
export function Icon({ icon, size = 22, tone = 'default' }: IconProps) {
  const color = useCSSVariable(tones[tone]);
  return (
    <SymbolView
      name={{ ios: icon.sf, android: icon.md, web: icon.md }}
      size={size}
      tintColor={typeof color === 'string' ? color : undefined}
    />
  );
}
