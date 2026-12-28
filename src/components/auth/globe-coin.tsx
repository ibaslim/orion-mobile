import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { beating, SignalRing } from '@/components/auth/signal-ring';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { EASE_PANEL } from '@/constants/motion';

/** Lets the screen where the address was chosen slide away first. */
const FLIP_DELAY_MS = 280;
const FLIP_MS = 560;
/** How far the ring grows, as a part of the coin's size: it stays clear of the text. */
const RING_REACH = 0.5;
/** How much of a beat the blink takes; the ring leaves with it. */
const BLINK_PART = 0.3;

/**
 * A globe on a coin with two faces: muted, and green for connected. It turns over once the server in
 * use has answered, then blinks like a live signal, each blink sending out a
 * ring like the waves in Orion's logo. It rests while another screen is open.
 */
export function GlobeCoin({ connected }: { connected: boolean }) {
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(0);
  const beat = useSharedValue(0);
  const shown = useRef(false);

  // On focus: the address is changed while another screen covers this one.
  useFocusEffect(
    useCallback(() => {
      const flips = connected && !shown.current;
      shown.current = connected;
      if (reduceMotion || !connected) {
        turn.set(connected ? 1 : 0);
        return;
      }
      if (flips) turn.set(withDelay(FLIP_DELAY_MS, withTiming(1, { duration: FLIP_MS, easing: EASE_PANEL })));
      // The first ring leaves as the green side lands.
      beat.set(withDelay(flips ? FLIP_DELAY_MS + FLIP_MS : FLIP_DELAY_MS, beating()));
      return () => {
        cancelAnimation(beat);
        beat.set(0);
      };
    }, [beat, connected, reduceMotion, turn]),
  );

  const coinStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 200 }, { rotateY: `${turn.get() * 180}deg` }],
  }));
  // The faces change places when the coin is edge-on.
  // In a blink the green dims towards the muted face under it, and comes back.
  const greenStyle = useAnimatedStyle(() => {
    const blink = Math.sin(Math.PI * Math.min(1, beat.get() / BLINK_PART));
    return { opacity: turn.get() > 0.5 ? 1 - blink * 0.7 : 0 };
  });

  return (
    <View className="size-7">
      <SignalRing beat={beat} reach={RING_REACH} />
      <Animated.View className="absolute inset-0" style={coinStyle}>
        <View className="absolute inset-0 items-center justify-center rounded-full bg-surface-muted">
          <Icon icon={ICONS.domain} size={17} tone="muted" />
        </View>
        <Animated.View className="absolute inset-0 items-center justify-center rounded-full bg-success" style={greenStyle}>
          <Icon icon={ICONS.domain} size={17} tone="onSuccess" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
