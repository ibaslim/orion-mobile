import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const SLIDE_MS = 240;

export type TabsProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

type Box = { x: number; width: number };

/**
 * A row of tabs on a hairline, sharing the width equally, with an underline that slides to the
 * selected one. Use it to switch between views of one screen. Ported from the guardgo app's Tabs
 * (its scrolling mode, for many tabs, isn't needed here yet).
 */
export function Tabs<T extends string>({ options, value, onChange }: TabsProps<T>) {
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
    x.set(withTiming(box.x, timing));
    width.set(withTiming(box.width, timing));
  }, [box, x, width]);

  const underline = useAnimatedStyle(() => ({ width: width.get(), transform: [{ translateX: x.get() }] }));

  return (
    <View accessibilityRole="tablist" className="flex-row border-b border-border">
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
            className="h-11 flex-1 items-center justify-center active:bg-surface-muted">
            <Text
              numberOfLines={1}
              // The link colour: sky-500 text is too light on a light background.
              className={`text-[15px] ${on ? 'font-semibold text-sky-700 dark:text-sky-400' : 'font-medium text-content-muted'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      {box ? (
        <Animated.View pointerEvents="none" style={underline} className="absolute -bottom-px left-0 h-0.5 bg-primary" />
      ) : null}
    </View>
  );
}
