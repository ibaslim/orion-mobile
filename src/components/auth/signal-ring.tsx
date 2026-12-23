import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

/** From one signal to the next. The ring leaves at the start of a beat; the rest is still. */
const BEAT_MS = 2000;
const RING_PART = 0.45;

/** For a shared value at 0: runs it to 1 on every beat. */
export const beating = () => withRepeat(withTiming(1, { duration: BEAT_MS, easing: Easing.linear }), -1);

/**
 * The ring a connected domain sends out, like the waves in Orion's logo. It fills its parent, behind
 * what it leaves from, and grows by `reach` times its size. Unseen while `beat` is 0.
 */
export function SignalRing({ beat, reach }: { beat: SharedValue<number>; reach: number }) {
  const style = useAnimatedStyle(() => {
    const left = 1 - Math.min(1, beat.get() / RING_PART);
    return { opacity: beat.get() === 0 ? 0 : left * 0.8, transform: [{ scale: 1 + reach * (1 - left ** 3) }] };
  });
  return <Animated.View className="rounded-full border-2 border-success" style={[StyleSheet.absoluteFill, style]} />;
}
