import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

/** How far the thumb goes: the track (52), less the thumb (26) and 3 on each side. */
const TRAVEL = 20;
const MOVE = { duration: 160, easing: Easing.out(Easing.cubic) };

export type ToggleProps = {
  /** Read aloud; the visible label is the row's. */
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
};

/** An on/off switch as drawn in the Figma design, the same on iOS and Android. */
export function Toggle({ label, hint, value, onValueChange }: ToggleProps) {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(value ? TRAVEL : 0);
  useEffect(() => {
    const target = value ? TRAVEL : 0;
    x.set(reduceMotion ? target : withTiming(target, MOVE));
  }, [reduceMotion, value, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  // The accent fades in over the grey as the thumb crosses.
  const track = useAnimatedStyle(() => ({ opacity: x.get() / TRAVEL }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      hitSlop={12}
      onPress={() => onValueChange(!value)}
      className="h-8 w-[52px] justify-center overflow-hidden rounded-full bg-content-muted px-[3px]">
      <Animated.View className="bg-primary" style={[StyleSheet.absoluteFill, track]} />
      <Animated.View className="size-[26px] rounded-full bg-on-primary" style={thumb} />
    </Pressable>
  );
}
