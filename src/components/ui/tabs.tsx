import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';

const SLIDE_MS = 240;
/** Beside each `prominent` label (dp). Its underline is only as wide as the label. */
const PROMINENT_PAD = 11;

export type TabsProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** For more tabs than fit: each as wide as its label, scrolling sideways to the screen's edges. */
  scroll?: boolean;
  /** The selected tab in the main text colour with a thicker underline under the label alone, for a screen's header. */
  prominent?: boolean;
};

type Box = { x: number; width: number };

/**
 * A row of tabs on a hairline, sharing the width equally, with an underline that slides to the
 * selected one. Use it to switch between views of one screen. Ported from the guardgo app's Tabs.
 */
export function Tabs<T extends string>({ options, value, onChange, scroll = false, prominent = false }: TabsProps<T>) {
  const [boxes, setBoxes] = useState<Partial<Record<T, Box>>>({});
  const placed = useRef(false);

  const box = boxes[value];
  const x = useSharedValue(0);
  const width = useSharedValue(0);

  useEffect(() => {
    if (!box) return;
    // The first measurement places the underline without sliding in from the left edge.
    const duration = placed.current ? SLIDE_MS : 0;
    placed.current = true;
    const timing = { duration, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };
    const inset = prominent ? PROMINENT_PAD : 0;
    x.set(withTiming(box.x + inset, timing));
    width.set(withTiming(box.width - 2 * inset, timing));
  }, [box, prominent, x, width]);

  // A tab chosen near the edge scrolls towards the middle, so the ones after it can be reached.
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width: screenWidth } = useWindowDimensions();
  useEffect(() => {
    if (scroll && box) strip.current?.scrollTo({ x: Math.max(box.x + box.width / 2 - screenWidth / 2, 0) });
  }, [box, screenWidth, scroll]);

  const underline = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));

  const row = (
    <View accessibilityRole="tablist" className={`flex-row ${scroll ? '' : 'border-b border-border'}`}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            onLayout={(event) => {
              const { x: left, width: wide } = event.nativeEvent.layout;
              setBoxes((current) => {
                const known = current[option.value];
                return known && known.x === left && known.width === wide
                  ? current
                  : { ...current, [option.value]: { x: left, width: wide } };
              });
            }}
            className={`h-11 items-center justify-center active:bg-surface-muted ${scroll ? (prominent ? '' : 'px-3.5') : 'flex-1'}`}
            style={prominent ? { paddingHorizontal: PROMINENT_PAD } : undefined}>
            <Text
              numberOfLines={1}
              // The link colour: sky-500 text is too light on a light background.
              className={`${prominent ? 'text-sm' : 'text-[15px]'} ${on ? `font-semibold ${prominent ? 'text-content' : 'text-sky-700 dark:text-sky-400'}` : 'font-medium text-content-muted'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      {box ? (
        <Animated.View pointerEvents="none" style={underline} className={`absolute left-0 bg-primary ${prominent ? 'h-[3px]' : 'h-0.5'} ${scroll ? 'bottom-0' : '-bottom-px'}`} />
      ) : null}
    </View>
  );

  if (!scroll) return row;
  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="-mx-5 border-b border-border"
      contentContainerClassName={prominent ? 'px-[5px]' : 'px-1.5'}>
      {row}
    </ScrollView>
  );
}
