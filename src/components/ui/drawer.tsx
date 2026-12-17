import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Keyboard, Modal, PanResponder, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const OPEN_MS = 240;
const CLOSE_MS = 180;
const MAX_WIDTH = 320;
// A drag to the left closes the drawer past this distance (dp) or speed (dp per ms).
const DISMISS_DISTANCE = 64;
const DISMISS_VELOCITY = 0.5;
const TAP_SLOP = 8;

type DrawerProps = {
  visible: boolean;
  /** Called on a tap outside, a swipe to the left, or Android's back. */
  onClose: () => void;
  children: ReactNode;
};

/** A panel from the left edge, over the whole screen and the tab dock. Built like `Sheet`. */
export function Drawer({ visible, onClose, children }: DrawerProps) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(MAX_WIDTH, windowWidth * 0.85);
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);

  // Mount as soon as it opens; it unmounts after the close animation.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      drag.set(0);
      progress.set(withTiming(1, { duration: reduceMotion ? 0 : OPEN_MS, easing: Easing.out(Easing.cubic) }));
      return;
    }
    const finishClose = () => setMounted(false);
    progress.set(
      withTiming(0, { duration: reduceMotion ? 0 : CLOSE_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(finishClose);
      }),
    );
  }, [visible, mounted, reduceMotion, progress, drag]);

  // Only a sideways drag is taken, so rows stay tappable and the list still scrolls.
  const panelPan = useMemo(() => {
    const settle = () => drag.set(withTiming(0, { duration: CLOSE_MS }));
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.dx < -TAP_SLOP && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => drag.set(Math.min(g.dx, 0)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -DISMISS_DISTANCE || g.vx < -DISMISS_VELOCITY) onClose();
        else settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [drag, onClose]);

  // A tap, or a swipe towards the edge the drawer came from.
  const backdropPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderRelease: (_, g) => {
          if (g.dx < TAP_SLOP) onClose();
        },
      }),
    [onClose],
  );

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() * Math.max(1 + drag.get() / width, 0) }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() - 1) * width + drag.get() }],
  }));

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View className="flex-1">
        <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, backdropStyle]}>
          <View
            {...backdropPan.panHandlers}
            collapsable={false}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onAccessibilityTap={onClose}
            className="flex-1 bg-overlay"
          />
        </Animated.View>
        <Animated.View style={[{ width, height: '100%' }, panelStyle]}>
          {/* `collapsable={false}`: a flattened view would never receive the drag (see Sheet). */}
          <View
            {...panelPan.panHandlers}
            collapsable={false}
            accessibilityViewIsModal
            className="flex-1 border-r border-border bg-surface">
            {children}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
