import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';

const SHOW_MS = 180;

/**
 * A round button floating above the tab bar that takes a long list back to its top. It fades and
 * rises in once the list has been scrolled down, and stays out of the way (and untappable) before
 * then. Opacity and transform only, as the app's animation rule asks.
 */
export function ScrollTopButton({ visible, bottom, onPress }: { visible: boolean; bottom: number; onPress: () => void }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(visible ? 1 : 0, { duration: reduceMotion ? 0 : SHOW_MS, easing: Easing.out(Easing.cubic) }));
  }, [visible, reduceMotion, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 12 }, { scale: 0.9 + progress.get() * 0.1 }],
  }));

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[{ position: 'absolute', right: 20, bottom }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to top"
        accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
        hitSlop={8}
        onPress={onPress}
        className="size-12 items-center justify-center rounded-full border border-border bg-surface shadow-md active:bg-surface-muted">
        <Icon icon={ICONS.arrowUp} size={20} tone="primary" />
      </Pressable>
    </Animated.View>
  );
}
