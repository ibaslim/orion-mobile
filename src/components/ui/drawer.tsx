import { useEffect, useMemo, type ReactNode } from 'react';
import { Keyboard, PanResponder, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { usePanelBack, usePanelDrag, usePanelMotion } from '@/hooks/use-panel-motion';

const OPEN_MS = 320;
const CLOSE_MS = 300;
/** Fills a phone, as in the Figma design; on a tablet it stops here. */
const MAX_WIDTH = 480;
const TAP_SLOP = 8;

type DrawerProps = {
  visible: boolean;
  /** Called on a tap outside (where there is any), a swipe to the left, or Android's back. */
  onClose: () => void;
  /** Called once it has slid away. Open another screen from here, so the two don't animate at once. */
  onClosed?: () => void;
  children: ReactNode;
};

/**
 * A panel from the left edge. It stays built while closed, waiting off the screen, so opening it only has
 * to slide it in: building the side menu on each tap held the slide back for up to a second. It isn't a
 * `Modal`, which builds its content each time: place it last in what it should cover.
 */
export function Drawer({ visible, onClose, onClosed, children }: DrawerProps) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(MAX_WIDTH, windowWidth);
  const motion = usePanelMotion({ visible, onClosed: () => onClosed?.(), openMs: OPEN_MS, closeMs: CLOSE_MS });
  const { away, measure } = motion;
  // Only a sideways drag is taken, so rows stay tappable and the list still scrolls.
  const drag = usePanelDrag({ motion, direction: 'left', onClose });

  usePanelBack(visible, onClose);
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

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

  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -away.get() * width }] }));

  return (
    // Closed, or on its way out, it lets touches and screen readers through to what it covered.
    // `collapsable={false}` here and below, as in MenuBackdrop: changing these props must not rebuild the views.
    <View
      collapsable={false}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      className="absolute inset-0">
      <GestureHandlerRootView style={{ flex: 1 }}>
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
        <GestureDetector gesture={drag}>
          <Animated.View
            onLayout={(event) => measure(event.nativeEvent.layout.width)}
            style={[{ width, height: '100%' }, panelStyle]}>
            <View collapsable={false} accessibilityViewIsModal={visible} className="flex-1 bg-page">
              {children}
            </View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}
