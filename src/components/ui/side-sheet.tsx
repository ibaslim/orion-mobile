import { createContext, use, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { HostedPanel } from '@/components/ui/panel-host';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useBuiltAhead } from '@/hooks/use-built-ahead';
import { useDropFocus, usePanelKeyboard } from '@/hooks/use-panel-keyboard';
import { usePanelBack, usePanelDrag, usePanelMotion } from '@/hooks/use-panel-motion';

const OPEN_MS = 320;
const CLOSE_MS = 300;
/** Fills a phone, as in the Figma design; on a tablet it stops here. */
const MAX_WIDTH = 480;
const TAP_SLOP = 8;
/** Between the cards and round them. */
const CONTENT = { gap: 10, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4 };
/** Kept between a revealed card and the edges of the list. */
const REVEAL_GAP = 12;
/** Kept under the buttons, above the keyboard too. */
const FOOTER_GAP = 12;
/** Kept between the footer and the field being typed in. */
const FIELD_GAP = 24;

export type SideSheetRef = { scrollTo: (y: number) => void };

type Box = { y: number; height: number };
const RevealContext = createContext<(box: Box) => void>(() => {});

/** Scrolls a card that has grown (a calendar, an unfolded list, suggestions) into view, by no more than it takes. */
export const useReveal = () => use(RevealContext);

type SideSheetProps = {
  visible: boolean;
  /** Called on the close button, a swipe to the right, a tap outside (where there is any) or Android's back. */
  onClose: () => void;
  title: string;
  /** Scrolls between the header and the footer. */
  children: ReactNode;
  /** Pinned under the content, and above the keyboard. */
  footer: ReactNode;
  ref?: Ref<SideSheetRef>;
};

/**
 * A panel from the right edge, over the whole signed-in area: the filters. It is built in a quiet moment and
 * kept, as a `Sheet` with `keepBuilt` is, so a tap opens it at once. Its content keeps its state between
 * openings: reset it on opening (the scroll position is reset here).
 */
export function SideSheet(props: SideSheetProps) {
  return (
    <HostedPanel open={props.visible}>
      <BuiltSideSheet {...props} />
    </HostedPanel>
  );
}

function BuiltSideSheet(props: SideSheetProps) {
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
        <SidePanel {...props} />
      </GestureHandlerRootView>
    </View>
  );
}

function SidePanel({ visible, onClose, title, children, footer, ref }: SideSheetProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const width = Math.min(MAX_WIDTH, windowWidth);
  const motion = usePanelMotion({ visible, onClosed: () => {}, openMs: OPEN_MS, closeMs: CLOSE_MS });
  const { away, measure } = motion;
  // Only a sideways drag is taken, so rows stay tappable and the list still scrolls.
  const drag = usePanelDrag({ motion, direction: 'right', onClose });
  useDropFocus(visible);

  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const offset = useRef(0);
  const viewport = useRef(0);
  const [footerHeight, setFooterHeight] = useState(0);

  const scrollTo = (y: number, animated = true) => scroll.current?.scrollTo({ y: Math.max(y, 0), animated });
  useImperativeHandle(ref, () => ({ scrollTo: (y) => scrollTo(y) }));

  // It stays built, so it would open where it was last scrolled to.
  useEffect(() => {
    if (visible) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [visible]);

  const raised = usePanelKeyboard(away);
  const reveal = ({ y, height }: Box) => {
    // The keyboard, with the footer on it, covers the end of the list.
    const hidden = y + height + REVEAL_GAP - (offset.current + viewport.current - raised.get());
    // Never so far that the card's own top goes out of view.
    if (hidden > 0) scrollTo(Math.min(offset.current + hidden, y - REVEAL_GAP));
  };

  // A tap outside, or a swipe towards the edge the panel came from.
  const backdropPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderRelease: (_, g) => {
          if (g.dx > -TAP_SLOP) onClose();
        },
      }),
    [onClose],
  );

  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: away.get() * width }] }));
  // An iPhone's inset already leaves the design's gap under the buttons.
  const gap = Platform.OS === 'ios' && insets.bottom > 0 ? 0 : FOOTER_GAP;
  const bottom = insets.bottom + gap;
  // The footer rides up over the list, which is not resized: the list gets that much more to scroll instead.
  const footerStyle = useAnimatedStyle(() => {
    const up = raised.get();
    return { transform: [{ translateY: -up - Math.min(up, FOOTER_GAP - gap) }] };
  });

  return (
    <View className="flex-1 items-end">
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

      <GestureDetector gesture={drag}>
        <Animated.View
          onLayout={(event) => measure(event.nativeEvent.layout.width)}
          style={[{ width, height: '100%' }, panelStyle]}>
          <View
            collapsable={false}
            accessibilityViewIsModal={visible}
            className="flex-1 bg-page"
            style={{ paddingTop: insets.top }}>
            <View className="h-11 flex-row items-center justify-between pl-5 pr-2">
              <Text accessibilityRole="header" className="text-xl font-bold text-content">
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                className="size-11 items-center justify-center rounded-full active:bg-surface-muted">
                <Icon icon={ICONS.close} size={20} />
              </Pressable>
            </View>

            <View className="flex-1">
              <KeyboardAwareScrollView
                ref={scroll}
                enabled={visible}
                bottomOffset={footerHeight + FIELD_GAP}
                // Closing the keyboard leaves the scroll where it is.
                disableScrollOnKeyboardHide
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onScroll={(event) => {
                  offset.current = event.nativeEvent.contentOffset.y;
                }}
                onLayout={(event) => {
                  viewport.current = event.nativeEvent.layout.height;
                }}
                contentContainerStyle={CONTENT}>
                <RevealContext value={reveal}>{children}</RevealContext>
              </KeyboardAwareScrollView>
            </View>

            <Animated.View className="bg-page" style={footerStyle}>
              {/* It goes on below the screen: a keyboard that goes at once would show the list there. */}
              <View className="absolute inset-x-0 top-full bg-page" style={{ height: windowHeight }} />
              <View
                onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height - bottom + FOOTER_GAP)}
                className="gap-2 px-3 pt-3"
                style={{ paddingBottom: bottom }}>
                {footer}
              </View>
            </Animated.View>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
