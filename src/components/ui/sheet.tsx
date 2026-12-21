import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Keyboard, Modal, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/text';
import { ToastHost } from '@/components/ui/toast-host';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

const OPEN_MS = 280;
const CLOSE_MS = 200;
// Gap kept above the sheet so the screen behind stays visible.
const TOP_GAP = 24;
// A drag on the header closes the sheet when released past this distance (dp) or faster than this
// speed (dp per ms); otherwise it springs back.
const DISMISS_DISTANCE = 72;
const DISMISS_VELOCITY = 0.5;
// Movement past which a touch is a drag, not a tap (on the header's close button or the backdrop).
const TAP_SLOP = 8;
const SPRING_BACK = { damping: 22, stiffness: 220 };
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
 * Bottom sheet over the current screen, copied from the guardgo app (components/ui/sheet.tsx).
 * Swipe its header (grab handle and title) down to close it.
 */
export function Sheet({ visible, onClose, title, children, footer, size = 'auto', onDismissed }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight();
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const panelHeight = useSharedValue(windowHeight);
  // How far the header has been dragged down, on top of the open/close slide.
  const drag = useSharedValue(0);

  // Claimed on touch-down: waiting for the finger to move first never got the drag on Android.
  // Only in the bubble phase, so a touch that starts on the close button is still the button's
  // (the deepest view asks first); a drag that starts there is taken over once it moves down.
  // Once ours, the drag is kept: handing it over mid-way would leave the sheet stuck where the
  // drag had got to. Dragging doesn't re-render, so a new responder (when onClose changes) never
  // cuts a gesture short.
  const headerPan = useMemo(() => {
    const springBack = () => drag.set(withSpring(0, SPRING_BACK));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_, g) => g.dy > TAP_SLOP && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.set(Math.max(g.dy, 0)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (g.dy > DISMISS_DISTANCE || g.vy > DISMISS_VELOCITY) onClose();
        else springBack();
      },
      onPanResponderTerminate: springBack,
    });
  }, [drag, onClose]);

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

  // Mount as soon as the sheet opens; it unmounts after the close animation.
  if (visible && !mounted) {
    setMounted(true);
  }

  // A text field typed in earlier would take focus back when the sheet closes, and the scroll view
  // would scroll to it. Drop its focus as the sheet opens (only then, so a search box can be used).
  useEffect(() => {
    if (visible) Keyboard.dismiss();
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      // A sheet closed by dragging slid away from where the drag left it: start the next one fresh.
      drag.set(0);
      progress.set(withTiming(1, { duration: reduceMotion ? 0 : OPEN_MS, easing: Easing.out(Easing.cubic) }));
      return;
    }
    const finishClose = () => {
      setMounted(false);
      // iOS reports this from the Modal's onDismiss instead, once the native modal is gone.
      if (Platform.OS !== 'ios') onDismissed?.();
    };
    progress.set(
      withTiming(0, { duration: reduceMotion ? 0 : CLOSE_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(finishClose);
      })
    );
  }, [visible, mounted, reduceMotion, progress, drag, onDismissed]);

  // The backdrop fades as the sheet is dragged down, so the drag reads as closing.
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.get() * (1 - Math.min(drag.get() / Math.max(panelHeight.get(), 1), 1)),
  }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * panelHeight.get() + drag.get() }],
  }));

  const maxHeight = windowHeight - insets.top - TOP_GAP - keyboardHeight;
  const tallHeight = Math.min(maxHeight, windowHeight * 0.85);

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      // iOS can only present another screen (image picker, ...) once the modal is gone.
      onDismiss={Platform.OS === 'ios' ? onDismissed : undefined}>
      <View className="flex-1 justify-end" style={{ paddingBottom: keyboardHeight }}>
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

        <Animated.View
          style={[panelStyle, { maxHeight, height: size === 'tall' ? tallHeight : undefined }]}
          onLayout={(event) => panelHeight.set(event.nativeEvent.layout.height)}>
          {/* Auto-size sheets take their content's height: `flex-1` here would collapse them to nothing. */}
          <View
            accessibilityViewIsModal
            className={`rounded-t-[28px] bg-surface ${size === 'tall' ? 'flex-1' : 'shrink'}`}
            style={{ paddingBottom: keyboardHeight > 0 ? 12 : insets.bottom + 12 }}>
            {/*
              The drag area. `collapsable={false}` is required: a view with only layout props is
              flattened out of the native tree (New Architecture), and its pan responder would then
              never receive a touch.
            */}
            <View {...headerPan.panHandlers} collapsable={false}>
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

            <View className={size === 'tall' ? 'flex-1' : 'shrink'}>{children}</View>
            {footer ? <View className="gap-2 px-6 pt-3">{footer}</View> : null}
          </View>
        </Animated.View>
        {/* A modal covers the app-level toast, so the sheet shows its own. */}
        <ToastHost />
      </View>
    </Modal>
  );
}
