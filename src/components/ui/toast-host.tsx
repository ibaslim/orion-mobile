import { useEffect, useSyncExternalStore } from 'react';
import { Pressable } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { FadeInDown, FadeOutDown, ReduceMotion, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Toast } from '@/components/ui/toast';
import { getToast, hideToast, subscribeToast } from '@/services/toast';
import type { ToastVariant } from '@/types/ui';

const BOTTOM_GAP = 54;
/** Space between the toast and the top of the keyboard. */
const KEYBOARD_GAP = 32;
const DURATION_MS: Record<ToastVariant, number> = { success: 2300, warning: 2800, failure: 3300 };

/**
 * Shows the current toast (see `toast` in services/toast.ts) centred at the bottom of the screen,
 * above everything else. Mount it once, at the app root. Tap the toast to dismiss it early.
 */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  // Rides up and down with the keyboard: 0 while it is closed, minus its height while it is open.
  const { height: keyboard } = useReanimatedKeyboardAnimation();
  const place = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(KEYBOARD_GAP - keyboard.get(), insets.bottom + BOTTOM_GAP) }],
  }));
  const current = useSyncExternalStore(subscribeToast, getToast, getToast);
  const id = current?.id;
  const variant = current?.variant;

  useEffect(() => {
    if (id === undefined || variant === undefined) return;
    const timer = setTimeout(() => hideToast(id), DURATION_MS[variant]);
    return () => clearTimeout(timer);
  }, [id, variant]);

  // The outer view stays, so the last toast can still fade out inside it. It is as tall as the screen:
  // Android ignores taps on a child that sits outside its parent.
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, elevation: 9999 }, place]}>
      {current ? (
        <Animated.View
          key={current.id}
          entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
          exiting={FadeOutDown.duration(180).reduceMotion(ReduceMotion.System)}
          // Out of the flow, so a toast replacing another crosses over it instead of pushing it.
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}
          pointerEvents="box-none">
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={() => hideToast(current.id)}>
            <Toast message={current.message} variant={current.variant} />
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
