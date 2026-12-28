import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_PANEL } from '@/constants/motion';

const FOLD_MS = 260;

/**
 * Content that slides open and closed under its header, moving what is below along with it. It stays
 * mounted while closed, so opening builds nothing. It animates a height, which lays the screen out on every
 * frame: keep it to short content, not long lists.
 */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(open ? 1 : 0);
  /** The content's full height, once measured. */
  const height = useSharedValue(0);

  useEffect(() => {
    shown.set(withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : FOLD_MS, easing: EASE_PANEL }));
  }, [open, reduceMotion, shown]);

  const motion = useAnimatedStyle(() => {
    const part = shown.get();
    return { height: height.get() * part, opacity: part };
  });

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[{ overflow: 'hidden' }, motion]}>
      {/* Absolute, so it always measures its full height: in the flow, a closed (0-high) box makes it 0 too,
          and it could never open again. */}
      <View collapsable={false} className="absolute inset-x-0 top-0" onLayout={(event) => height.set(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}
