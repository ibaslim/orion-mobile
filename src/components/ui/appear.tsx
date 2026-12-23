import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { APPEAR_MS, EASE_OUT } from '@/constants/motion';

export type AppearProps = ViewProps & {
  /** Waits this long first, to bring items in one after the other. */
  delay?: number;
  /** Where it settles from, in dp: below its place, or above it when negative. */
  from?: number;
};

/**
 * Fades its content in as it mounts, settling a few dp into place. Give it a `key` to play again when
 * the content is replaced. It drives a plain style rather than Reanimated's `entering`, so it is safe
 * inside lists that detach their off-screen rows.
 */
export function Appear({ delay = 0, from = 8, style, children, ...props }: AppearProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) progress.set(1);
    else progress.set(withDelay(delay, withTiming(1, { duration: APPEAR_MS, easing: EASE_OUT })));
  }, [delay, progress, reduceMotion]);

  const motion = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * from }],
  }));

  return (
    <Animated.View {...props} style={[style, motion]}>
      {children}
    </Animated.View>
  );
}
