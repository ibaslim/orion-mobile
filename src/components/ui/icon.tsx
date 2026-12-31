import { useCSSVariable } from 'uniwind';

import type { AppIcon } from '@/types/ui';

const tones = {
  default: '--color-content',
  muted: '--color-content-muted',
  primary: '--color-primary',
  danger: '--color-field-error',
  field: '--color-field-icon',
  success: '--color-success',
  warning: '--color-fall',
  /** For an icon on the primary colour, e.g. the primary button. */
  onPrimary: '--color-on-primary',
  /** For an icon on the danger colour, e.g. a destructive button. */
  onDanger: '--color-on-danger',
  /** For an icon on the success colour, e.g. the connected globe on sign-in. */
  onSuccess: '--color-success-surface',
} as const;

export type IconTone = keyof typeof tones;

export type IconProps = {
  icon: AppIcon;
  size?: number;
  tone?: IconTone;
};

/** The design's line weight, on Lucide's 24-point canvas: it scales with the icon's size. */
const STROKE_WIDTH = 1.8;

/** A Lucide icon in a theme colour, the same on every platform. */
export function Icon({ icon: Glyph, size = 22, tone = 'default' }: IconProps) {
  const color = useCSSVariable(tones[tone]);
  return <Glyph size={size} strokeWidth={STROKE_WIDTH} color={typeof color === 'string' ? color : undefined} />;
}
