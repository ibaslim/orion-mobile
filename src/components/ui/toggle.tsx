import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** `travel` is how far the thumb goes: the track, less the thumb and 3 on each side. */
const SIZES = {
  /** As in Settings. */
  regular: { travel: 18, track: 'h-[26px] w-11', thumb: 'size-5' },
  /** As in the filters. */
  large: { travel: 20, track: 'h-8 w-[52px]', thumb: 'size-[26px]' },
} as const;
const MOVE = { duration: 160, easing: Easing.out(Easing.cubic) };

export type ToggleProps = {
  /** Read aloud; the visible label is the row's. */
  label: string;
  hint?: string;
  value: boolean;
  size?: keyof typeof SIZES;
  onValueChange: (next: boolean) => void;
};

/** An on/off switch as drawn in the Figma design, the same on iOS and Android. */
export function Toggle({ label, hint, value, size = 'regular', onValueChange }: ToggleProps) {
  const { travel, track: trackSize, thumb: thumbSize } = SIZES[size];
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(value ? travel : 0);
  useEffect(() => {
    const target = value ? travel : 0;
    x.set(reduceMotion ? target : withTiming(target, MOVE));
  }, [reduceMotion, travel, value, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  // The accent fades in over the grey as the thumb crosses.
  const track = useAnimatedStyle(() => ({ opacity: x.get() / travel }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      hitSlop={12}
      onPress={() => onValueChange(!value)}
      className={`${trackSize} justify-center overflow-hidden rounded-full bg-content-muted px-[3px]`}>
      <Animated.View className="bg-primary" style={[StyleSheet.absoluteFill, track]} />
      <Animated.View className={`${thumbSize} rounded-full bg-on-primary`} style={thumb} />
    </Pressable>
  );
}
