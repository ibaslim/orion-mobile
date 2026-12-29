import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Keyboard, Modal, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useKeyboardHandler, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HostedPanel } from '@/components/ui/panel-host';
import { Text } from '@/components/ui/text';
import { ToastHost } from '@/components/ui/toast-host';
import { useBuiltAhead } from '@/hooks/use-built-ahead';
import { usePanelBack, usePanelDrag, usePanelMotion, usePresence } from '@/hooks/use-panel-motion';

const OPEN_MS = 340;
const CLOSE_MS = 300;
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
  /**
   * Builds the sheet in a quiet moment after its screen appears and keeps it, so a tap opens it at once
   * instead of building it first. For a sheet with much in it that is opened often, like the filters. Its
   * content keeps its state between openings: reset it, and its scroll position, on opening. Only inside
   * the signed-in area, whose layout has the `PanelHost`.
   */
  keepBuilt?: boolean;
};

/**
 * Bottom sheet over the current screen, first copied from the guardgo app (components/ui/sheet.tsx).
 * Swipe its header (grab handle and title) down to close it.
 */
export function Sheet({ keepBuilt = false, ...props }: SheetProps) {
  if (!keepBuilt) return <ModalSheet {...props} />;
  return (
    <HostedPanel open={props.visible}>
      <BuiltSheet {...props} />
    </HostedPanel>
  );
}

/** A plain view over the whole signed-in area: a `Modal` would be built again at each opening. */
function BuiltSheet({ onDismissed, ...props }: SheetProps) {
  const { visible, onClose } = props;
  const built = useBuiltAhead(visible);
  usePanelBack(visible, onClose);
  if (!built) return null;
  return (
    // `collapsable={false}` here and in the panel, as in MenuBackdrop: changing these props must not rebuild the views.
    <View
      collapsable={false}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      className="absolute inset-0">
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SheetPanel {...props} onClosed={() => onDismissed?.()} />
      </GestureHandlerRootView>
    </View>
  );
}

function ModalSheet({ onDismissed, ...props }: SheetProps) {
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
        {/* A modal covers the app-level toast, so the sheet shows its own. */}
        <ToastHost />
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
  // would scroll to it. Drop its focus as the sheet opens (only then, so a search box can be used), and
  // that of the sheet's own fields as it closes. Not when it is built ahead: the user may be typing.
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible || wasVisible.current) Keyboard.dismiss();
    wasVisible.current = visible;
  }, [visible]);

  const room = windowHeight - insets.top - TOP_GAP;
  const tall = size === 'tall';

  // The backdrop fades as the sheet is dragged down, so the drag reads as closing.
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));
  // How far the keyboard pushes the sheet up: over the phone's own buttons it only covers the room left for
  // them. Closed, a sheet kept built ignores the keyboard, which is then the screen's.
  // One already up when the sheet opens belongs to the screen's field and is on its way out: following it, the
  // sheet appeared high up and squashed, then dropped. So it only counts once it has gone, or rises again.
  const lowest = useSharedValue(0);
  const followed = useSharedValue(false);
  const raised = useDerivedValue(() => {
    const up = -keyboard.get();
    if (away.get() === 1) {
      lowest.set(up);
      followed.set(false);
      return 0;
    }
    if (up < lowest.get()) lowest.set(up);
    if (lowest.get() <= 0 || up > lowest.get() + 1) followed.set(true);
    return followed.get() ? Math.max(up - insets.bottom, 0) : 0;
  });
  const moving = useSharedValue(false);
  useKeyboardHandler(
    {
      onStart: () => {
        'worklet';
        moving.set(true);
      },
      onEnd: () => {
        'worklet';
        moving.set(false);
      },
    },
    [],
  );
  // The sheet's height without the keyboard. Its size meanwhile may be the squeezed one, so only a larger counts.
  const full = useSharedValue(0);
  /** How much of the sheet doesn't fit above the keyboard. */
  const over = useDerivedValue(() => {
    const up = raised.get();
    if (up === 0 || panelHeight.get() > full.get()) full.set(panelHeight.get());
    return Math.max(full.get() + up - room, 0);
  });
  // The sheet rides up as one piece: changing its size with every frame of the keyboard made it jerk, and its
  // list scroll back and forth. One too tall for the room left stops at the top and its footer goes on up over
  // the content; it only gets shorter once the keyboard has stopped.
  const squeezed = useDerivedValue(() => over.get() > 0 && !moving.get());
  const sizeStyle = useAnimatedStyle(() => {
    const maxHeight = squeezed.get() ? room - raised.get() : room;
    return tall ? { maxHeight, height: Math.min(maxHeight, windowHeight * 0.85) } : { maxHeight };
  });
  const panelStyle = useAnimatedStyle(() => {
    const up = squeezed.get() ? raised.get() : raised.get() - over.get();
    // Off the screen until its height is known.
    return { transform: [{ translateY: away.get() * ((panelHeight.get() || windowHeight) + up) - up }] };
  });
  const footerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: squeezed.get() ? 0 : -over.get() }],
  }));

  return (
    <View className="flex-1 justify-end">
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

      <Animated.View style={[sizeStyle, panelStyle]} onLayout={(event) => measure(event.nativeEvent.layout.height)}>
        {/* The sheet goes on below the screen: a keyboard that goes at once would show what is behind. */}
        <View className="absolute inset-x-0 top-full bg-surface" style={{ height: windowHeight }} />
        {/* Auto-size sheets take their content's height: `flex-1` here would collapse them to nothing. */}
        <View
          collapsable={false}
          accessibilityViewIsModal={visible}
          className={`rounded-t-[28px] bg-surface ${tall ? 'flex-1' : 'shrink'}`}
          style={{ paddingBottom: insets.bottom + 12 }}>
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
          {footer ? (
            <Animated.View className="bg-surface" style={footerStyle}>
              <View className="absolute inset-x-0 top-full bg-surface" style={{ height: windowHeight }} />
              <View className="gap-2 px-6 pt-3">{footer}</View>
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}
