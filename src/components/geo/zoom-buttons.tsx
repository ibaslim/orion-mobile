import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';

type ZoomButtonsProps = {
  /** It can't go any closer, or any further away. */
  atClosest: boolean;
  atFurthest: boolean;
  /** Closer by this many levels, or further away when negative. */
  onZoom: (levels: number) => void;
};

/** Zooms the map, or the CTI graph, in and out with one hand, over it. */
export function ZoomButtons({ atClosest, atFurthest, onZoom }: ZoomButtonsProps) {
  const buttons = [
    { label: 'Zoom in', icon: ICONS.add, levels: 1, end: atClosest },
    { label: 'Zoom out', icon: ICONS.minus, levels: -1, end: atFurthest },
  ];
  return (
    <View className="w-12 overflow-hidden rounded-3xl border border-border bg-surface">
      {buttons.map(({ label, icon, levels, end }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: end }}
          disabled={end}
          onPress={() => onZoom(levels)}
          className={`h-12 items-center justify-center active:bg-surface-muted ${levels < 0 ? 'border-t border-border' : ''}`}>
          <View className={end ? 'opacity-40' : ''}>
            <Icon icon={icon} size={22} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}
