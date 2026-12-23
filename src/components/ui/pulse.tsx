import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const HALF_MS = 750;

/** Wraps a group of grey placeholder shapes and breathes them together, so loading looks alive. */
export function Pulse({ style, children, ...props }: ViewProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withRepeat(withTiming(0.5, { duration: HALF_MS, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [opacity, reduceMotion]);

  const motion = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View {...props} style={[style, motion]}>
      {children}
    </Animated.View>
  );
}
