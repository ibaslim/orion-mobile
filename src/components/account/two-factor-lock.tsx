import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

/** Drawing units. The lock is drawn in a 96 × 120 box and scaled to `size`. */
const VIEW_W = 96;
const VIEW_H = 120;
/**
 * How far the shackle rises when open, in drawing units. The right leg is longer, so it stays in the
 * body while the left leg comes free, as on a real open padlock.
 */
const OPEN_LIFT = 16;

const EASE = Easing.out(Easing.cubic);
const CLOSE_MS = 320;
/** The accent fading in (as the shackle lands) or out (before it lifts). */
const LIGHT_MS = 160;
/** The body dips as the shackle lands: a short press, then back. */
const CLICK_DOWN_MS = 70;
const CLICK_UP_MS = 140;

// The body's top edge is at y 58. Shut, both legs end inside it; open (lifted 16), the left leg ends
// at 48 and clears it, while the right one still reaches 62.
const SHACKLE = 'M30 64 V46 a18 18 0 0 1 36 0 V78';

function Shackle({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={StyleSheet.absoluteFill}>
      <Path d={SHACKLE} stroke={color} strokeWidth={9} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Body({ fill, stroke, keyhole }: { fill: string; stroke: string; keyhole: string }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={StyleSheet.absoluteFill}>
      <Rect x={14} y={58} width={68} height={56} rx={14} fill={fill} stroke={stroke} strokeWidth={2} />
      <Circle cx={48} cy={82} r={7} fill={keyhole} />
      <Rect x={45} y={84} width={6} height={14} rx={3} fill={keyhole} />
    </Svg>
  );
}

const color = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback);

/**
 * A padlock for the 2FA status. Open and muted when 2FA is off; when it is on, the shackle drops shut,
 * the body takes the accent and dips once, like a lock clicking. It plays on arrival when 2FA is
 * already on, and whenever the status changes. Decorative: the status is also given as text.
 */
export function TwoFactorLock({ enabled, size = 88 }: { enabled: boolean; size?: number }) {
  const reduceMotion = useReducedMotion();
  const [primary, page, muted, surfaceMuted, border] = useCSSVariable([
    '--color-primary',
    '--color-page',
    '--color-content-muted',
    '--color-surface-muted',
    '--color-border',
  ]);

  // `shut`: 0 = shackle up, 1 = down. `lit`: how much of the accent shows. Both start at 0, so a lock
  // that is already on closes on arrival.
  const shut = useSharedValue(0);
  const lit = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    const target = enabled ? 1 : 0;
    if (reduceMotion) {
      shut.set(target);
      lit.set(target);
      return;
    }
    if (enabled) {
      // Locking: the shackle drops, the accent comes in as it lands, and the body dips once.
      shut.set(withTiming(1, { duration: CLOSE_MS, easing: EASE }));
      lit.set(withDelay(CLOSE_MS - LIGHT_MS, withTiming(1, { duration: LIGHT_MS, easing: EASE })));
      press.set(
        withSequence(
          withDelay(CLOSE_MS - CLICK_DOWN_MS, withTiming(0.95, { duration: CLICK_DOWN_MS, easing: EASE })),
          withTiming(1, { duration: CLICK_UP_MS, easing: EASE }),
        ),
      );
    } else {
      // Unlocking: the accent drains first, then the shackle lifts free.
      lit.set(withTiming(0, { duration: LIGHT_MS, easing: EASE }));
      shut.set(withDelay(LIGHT_MS / 2, withTiming(0, { duration: CLOSE_MS, easing: EASE })));
    }
  }, [enabled, reduceMotion, shut, lit, press]);

  const scale = size / VIEW_W;
  const shackleMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: -OPEN_LIFT * scale * (1 - shut.get()) }],
  }));
  const bodyMotion = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  // Only the accent layer fades. The muted layer under it stays opaque, so the lock is never
  // see-through mid-way and the shackle's legs never show through the body.
  const onLayer = useAnimatedStyle(() => ({ opacity: lit.get() }));

  const accent = color(primary, '#0ea5e9');
  const mutedInk = color(muted, '#64748b');

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: (size * VIEW_H) / VIEW_W }}>
      {/* The shackle sits behind the body, so its legs disappear into it. */}
      <Animated.View style={[StyleSheet.absoluteFill, shackleMotion]}>
        <Shackle color={mutedInk} />
        <Animated.View style={[StyleSheet.absoluteFill, onLayer]}>
          <Shackle color={accent} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, bodyMotion]}>
        <Body fill={color(surfaceMuted, '#f1f5f9')} stroke={color(border, '#e2e8f0')} keyhole={mutedInk} />
        <Animated.View style={[StyleSheet.absoluteFill, onLayer]}>
          <Body fill={accent} stroke={accent} keyhole={color(page, '#f8fafc')} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
