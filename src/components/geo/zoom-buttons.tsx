import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { MAP_MAX_ZOOM } from '@/constants/map';

type ZoomButtonsProps = {
  zoom: number;
  /** The furthest the map goes. */
  furthest: number;
  /** Closer by this many levels, or further away when negative. */
  onZoom: (levels: number) => void;
};

/** Zooms the map in and out with one hand, over the map. */
export function ZoomButtons({ zoom, furthest, onZoom }: ZoomButtonsProps) {
  const buttons = [
    { label: 'Zoom in', icon: ICONS.add, levels: 1, end: zoom >= MAP_MAX_ZOOM - 0.01 },
    { label: 'Zoom out', icon: ICONS.minus, levels: -1, end: zoom <= furthest + 0.01 },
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
