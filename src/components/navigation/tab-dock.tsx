import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useContext, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { SystemBarStrip } from '@/components/navigation/system-bar-strip';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { AppTab } from '@/constants/app-tabs';
import { EASE_OUT } from '@/constants/motion';
import type { AppIcon } from '@/types/ui';

const MOVE_MS = 220;
/** Between the bar and the bottom of the screen, or the phone's own buttons. */
const BOTTOM_GAP = 8;
/** How far the shadow reaches above the bar: a hidden bar slides this much further. */
const SHADOW_REACH = 24;

type TabDockProps = BottomTabBarProps & {
  /** The app's tabs (constants/app-tabs.ts), matched to the routes by name. */
  tabs: readonly AppTab[];
};

/** The tab's icon. The one just chosen grows into place. */
function TabIcon({ icon, focused }: { icon: AppIcon; focused: boolean }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (focused && !wasFocused.current && !reduceMotion) {
      scale.set(0.8);
      scale.set(withTiming(1, { duration: MOVE_MS, easing: EASE_OUT }));
    }
    wasFocused.current = focused;
  }, [focused, reduceMotion, scale]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={motion}>
      <Icon icon={icon} size={24} tone={focused ? 'primary' : 'muted'} />
    </Animated.View>
  );
}

/**
 * The tab bar, from the Figma design: a rounded bar floating above the bottom of the screen, an icon
 * over a label for every tab, the selected one in the primary colour. It sits over the content and reports its
 * height, with the gap under it, to the navigator, so screens can leave room for it. A screen hides
 * it with `tabBarStyle: { display: 'none' }`: it slides off the bottom and stays mounted.
 */
export function TabDock({ state, descriptors, emitter, navigateToTab, insets, tabs }: TabDockProps) {
  const reduceMotion = useReducedMotion();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const [shadow, edge] = useCSSVariable(['--color-dock-shadow', '--color-dock-edge']).map(String);

  const focusedRoute = state.routes[state.index];
  const hidden = StyleSheet.flatten(descriptors[focusedRoute.key]?.options.tabBarStyle)?.display === 'none';
  const height = useSharedValue(0);
  const away = useSharedValue(hidden ? 1 : 0);
  useEffect(() => {
    away.set(withTiming(hidden ? 1 : 0, { duration: reduceMotion ? 0 : MOVE_MS, easing: EASE_OUT }));
  }, [away, hidden, reduceMotion]);
  const dockMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: away.get() * (height.get() + SHADOW_REACH) }],
  }));

  return (
    <>
      <SystemBarStrip />
      <Animated.View
        // The space around the bar lets touches through to the content.
        pointerEvents={hidden ? 'none' : 'box-none'}
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
        onLayout={(event) => {
          height.set(event.nativeEvent.layout.height);
          reportHeight?.(event.nativeEvent.layout.height);
        }}
        style={[
          { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: insets.bottom + BOTTOM_GAP },
          dockMotion,
        ]}>
        <View
          accessibilityRole="tablist"
          className="min-h-15 flex-row rounded-[30px] bg-surface px-1"
          style={{
            boxShadow: [
              { offsetX: 0, offsetY: 8, blurRadius: 24, color: shadow },
              { offsetX: 0, offsetY: 0, spreadDistance: 1, color: edge },
            ],
          }}>
          {state.routes.map((route, index) => {
            const tab = tabs.find((item) => item.name === route.name);
            if (!tab) return null;
            const focused = state.index === index;
            const title = descriptors[route.key]?.options.title ?? tab.title;

            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };

            return (
              // As wide as its label plus an equal share of the space left, as in the design.
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={title}
                accessibilityState={{ selected: focused }}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                className="shrink grow items-center justify-center gap-0.5 py-2 active:opacity-60">
                <TabIcon icon={tab.icon} focused={focused} />
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  className={`text-xs font-semibold ${focused ? 'text-primary' : 'text-content-muted'}`}>
                  {title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    </>
  );
}
