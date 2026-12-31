import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_OUT } from '@/constants/motion';

/** How much is done, 0 to 100, as a bar that fills from the left (a transform, not a width). */
export function ProgressBar({ value, className = 'bg-primary' }: { value: number; className?: string }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(0);
  useEffect(() => {
    // Never empty while running, as on the web (6%), so the bar reads as started.
    scale.set(
      withTiming(Math.max(value, 6) / 100, { duration: reduceMotion ? 0 : 500, easing: EASE_OUT }),
    );
  }, [scale, value, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: scale.get() }] }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}
      className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
      <Animated.View
        style={[{ transformOrigin: 'left' }, style]}
        className={`h-full w-full rounded-full ${className}`}
      />
    </View>
  );
}
