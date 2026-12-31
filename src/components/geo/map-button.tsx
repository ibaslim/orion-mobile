import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { AppIcon } from '@/types/ui';

type MapButtonProps = {
  icon: AppIcon;
  label: string;
  /** What it stands for is on the map. */
  on: boolean;
  /** A `switch` turns its layer on and off itself; a `button` opens the choices. */
  role: 'switch' | 'button';
  onPress: () => void;
};

/** A round button over the map, filled while its layer shows. */
export function MapButton({ icon, label, on, role, onPress }: MapButtonProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'switch' ? { checked: on } : { selected: on }}
      onPress={onPress}
      className={`size-12 items-center justify-center rounded-full border active:opacity-70 ${on ? 'border-primary bg-primary' : 'border-border bg-surface'}`}>
      <Icon icon={icon} size={22} tone={on ? 'onPrimary' : 'default'} />
    </Pressable>
  );
}
