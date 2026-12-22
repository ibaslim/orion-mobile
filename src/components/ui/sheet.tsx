import { useEffect, useMemo, type ReactNode } from 'react';
import { Keyboard, Modal, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { ToastHost } from '@/components/ui/toast-host';
import { usePanelDrag, usePanelMotion, usePresence } from '@/hooks/use-panel-motion';

const OPEN_MS = 340;
const CLOSE_MS = 240;
// Gap kept above the sheet so the screen behind stays visible.
const TOP_GAP = 24;
// Movement past which a touch on the backdrop is a drag, not a tap.
const TAP_SLOP = 8;
const CROSS_LINE_1 = { transform: [{ rotate: '45deg' }] };
const CROSS_LINE_2 = { transform: [{ rotate: '-45deg' }] };

export type SheetProps = {
  visible: boolean;
  /** Called when the user taps outside, presses the close button, swipes the header down or uses the back gesture. */
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Pinned under the content, e.g. action buttons. */
  footer?: ReactNode;
  /** `tall` uses most of the screen height, for long or searchable lists. */
  size?: 'auto' | 'tall';
  /** Called once the sheet has fully closed. Use it to open another native screen, like the image picker. */
  onDismissed?: () => void;
};

/**
 * Bottom sheet over the current screen, first copied from the guardgo app (components/ui/sheet.tsx).
 * Swipe its header (grab handle and title) down to close it.
 */
export function Sheet({ onDismissed, ...props }: SheetProps) {
  const [present, takeDown] = usePresence(props.visible);
  return (
    <Modal
      visible={present}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
      // iOS can only present another screen (image picker, ...) once the modal is gone.
      onDismiss={Platform.OS === 'ios' ? onDismissed : undefined}>
      {/* Gestures need their own root inside a modal: it is a separate window on Android. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SheetPanel
          {...props}
          onClosed={() => {
            takeDown();
            // iOS reports this from the Modal's onDismiss instead, once the native modal is gone.
            if (Platform.OS !== 'ios') onDismissed?.();
          }}
        />
      </GestureHandlerRootView>
    </Modal>
  );
}

function SheetPanel({
  visible,
  onClose,
  onClosed,
  title,
  children,
  footer,
  size = 'auto',
}: Omit<SheetProps, 'onDismissed'> & { onClosed: () => void }) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const motion = usePanelMotion({ visible, onClosed, openMs: OPEN_MS, closeMs: CLOSE_MS });
  const { away, size: panelHeight, measure } = motion;
  const headerDrag = usePanelDrag({ motion, direction: 'down', onClose });
  // Follows the keyboard frame by frame (0, down to minus its height), so the sheet rides up with it.
  const { height: keyboard } = useReanimatedKeyboardAnimation();

  // Tap-to-close only. A Pressable covering the screen also fired after a swipe that ended on it.
  const backdropPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < TAP_SLOP && Math.abs(g.dy) < TAP_SLOP) onClose();
        },
      }),
    [onClose]
  );

  // A text field typed in earlier would take focus back when the sheet closes, and the scroll view
  // would scroll to it. Drop its focus as the sheet opens (only then, so a search box can be used).
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

  const room = windowHeight - insets.top - TOP_GAP;
  const tall = size === 'tall';

  // The backdrop fades as the sheet is dragged down, so the drag reads as closing.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));
  const liftStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(-keyboard.get(), 0) }));
  const panelStyle = useAnimatedStyle(() => {
    const maxHeight = room - Math.max(-keyboard.get(), 0);
    return {
      maxHeight,
      ...(tall ? { height: Math.min(maxHeight, windowHeight * 0.85) } : {}),
      // Off the screen until its height is known.
      transform: [{ translateY: away.get() * (panelHeight.get() || windowHeight) }],
    };
  });
  // The keyboard covers the phone's own buttons, so the room left for them goes as it rises.
  const insetStyle = useAnimatedStyle(() => ({ paddingBottom: Math.max(insets.bottom + keyboard.get(), 0) + 12 }));

  return (
    <Animated.View style={[{ flex: 1, justifyContent: 'flex-end' }, liftStyle]}>
      <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, backdropStyle]}>
        <View
          {...backdropPan.panHandlers}
          collapsable={false}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Close"
          onAccessibilityTap={onClose}
          className="flex-1 bg-overlay"
        />
      </Animated.View>

      <Animated.View style={panelStyle} onLayout={(event) => measure(event.nativeEvent.layout.height)}>
        {/* Auto-size sheets take their content's height: `flex-1` here would collapse them to nothing. */}
        <Animated.View
          accessibilityViewIsModal
          className={`rounded-t-[28px] bg-surface ${tall ? 'flex-1' : 'shrink'}`}
          style={insetStyle}>
          {/* The drag area. `collapsable={false}`: a flattened view would never receive the drag. */}
          <GestureDetector gesture={headerDrag}>
            <View collapsable={false}>
              <View className="items-center pb-1 pt-2">
                <View className="h-[5px] w-10 rounded-full bg-field-border" />
              </View>

              {title ? (
                <View className="flex-row items-center gap-3 py-2 pl-6 pr-4">
                  <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-lg font-semibold text-content">
                    {title}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={6}
                    onPress={onClose}
                    className="size-8 items-center justify-center rounded-full bg-surface-muted active:opacity-70">
                    {/*
                      The cross is drawn, not the close icon: the icon font's glyph sat a pixel or two off
                      the circle's centre on Android, which shows on a small round button.
                    */}
                    <View className="absolute h-0.5 w-3.5 rounded-full bg-content-muted" style={CROSS_LINE_1} />
                    <View className="absolute h-0.5 w-3.5 rounded-full bg-content-muted" style={CROSS_LINE_2} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          </GestureDetector>

          <View className={tall ? 'flex-1' : 'shrink'}>{children}</View>
          {footer ? <View className="gap-2 px-6 pt-3">{footer}</View> : null}
        </Animated.View>
      </Animated.View>
      {/* A modal covers the app-level toast, so the sheet shows its own. */}
      <ToastHost />
    </Animated.View>
  );
}
