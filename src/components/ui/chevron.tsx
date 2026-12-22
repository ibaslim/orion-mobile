import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { EASE_OUT, QUICK_MS } from '@/constants/motion';

const SIZE = 18;

/** The arrow of something that folds: down while closed, turning up as it opens. */
export function Chevron({ open }: { open: boolean }) {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    turn.set(withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : QUICK_MS, easing: EASE_OUT }));
  }, [open, reduceMotion, turn]);

  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 180}deg` }] }));

  return (
    // Its own size, so it turns about its centre wherever it is placed.
    <Animated.View style={[{ width: SIZE, height: SIZE }, motion]}>
      <Icon icon={ICONS.chevronDown} size={SIZE} tone="muted" />
    </Animated.View>
  );
}
