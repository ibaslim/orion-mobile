import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGenericKeyboardHandler, useReanimatedFocusedInput } from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

/**
 * The auth screens' background, from threat-intel-live.svg without its radar, sweeps and threat
 * circles: a dark world map with a network of collection nodes. The map is a picture; the nodes and
 * links are drawn once, still. Only the packets move, travelling along the links.
 *
 * Positions are the SVG's own (a 540 × 1169 canvas), scaled to cover the screen from the top, as the
 * SVG's `xMidYMin slice` does. Every packet moves by transform on the UI thread. Motion pauses while
 * the keyboard is on its way (see `usePausableTime`), and reduce motion hides the packets.
 */

const CANVAS = { width: 540, height: 1169 };

const CYAN = '#22D3EE';
const CYAN_LIGHT = '#67E8F9';
const PACKET_CORE = '#CFFAFE';

type Point = { x: number; y: number };

const NODES: Point[] = [
  { x: 36.8, y: 148.4 },
  { x: 73.4, y: 155.9 },
  { x: 163.3, y: 205.1 },
  { x: 188.1, y: 126.5 },
  { x: 179.1, y: 265.8 },
  { x: 53.3, y: 395.5 },
  { x: 212, y: 438.4 },
  { x: 165.9, y: 575.6 },
  { x: 292.1, y: 292.4 },
  { x: 373.5, y: 257.5 },
  { x: 377.6, y: 326.1 },
];

/** A quadratic curve: from, control point, to. */
type Curve = [Point, Point, Point];

const curve = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number): Curve => [
  { x: x1, y: y1 },
  { x: cx, y: cy },
  { x: x2, y: y2 },
];

/** The dotted links drawn between nodes. */
const LINKS: Curve[] = [
  curve(36.8, 148.4, 55.1, 145.4, 73.4, 155.9),
  curve(163.3, 205.1, 175.7, 142.7, 188.1, 126.5),
  curve(179.1, 265.8, 195.6, 311.7, 212, 438.4),
  curve(73.4, 155.9, 126.3, 183.4, 179.1, 265.8),
  curve(179.1, 265.8, 235.6, 246.6, 292.1, 292.4),
  curve(292.1, 292.4, 334.9, 288.1, 377.6, 326.1),
  curve(36.8, 148.4, 164.5, 167.6, 292.1, 292.4),
];

/** The packets: the route each travels, how long one trip takes and when the first starts (ms). */
const PACKETS: { route: Curve; duration: number; delay: number }[] = [
  { route: curve(36.8, 148.4, 55.1, 145.4, 73.4, 155.9), duration: 5000, delay: 0 },
  { route: curve(73.4, 155.9, 118.4, 156.9, 163.3, 205.1), duration: 6000, delay: 600 },
  { route: curve(73.4, 155.9, 118.4, 156.9, 163.3, 205.1), duration: 6000, delay: 3600 },
  { route: curve(163.3, 205.1, 175.7, 142.7, 188.1, 126.5), duration: 7000, delay: 1200 },
  { route: curve(53.3, 395.5, 109.6, 447.3, 165.9, 575.6), duration: 8000, delay: 1800 },
  { route: curve(53.3, 395.5, 109.6, 447.3, 165.9, 575.6), duration: 8000, delay: 5800 },
  { route: curve(179.1, 265.8, 195.6, 311.7, 212, 438.4), duration: 5000, delay: 2400 },
  { route: curve(212, 438.4, 188.9, 466.5, 165.9, 575.6), duration: 6000, delay: 3000 },
  { route: curve(212, 438.4, 188.9, 466.5, 165.9, 575.6), duration: 6000, delay: 6000 },
  { route: curve(73.4, 155.9, 126.3, 183.4, 179.1, 265.8), duration: 7000, delay: 3700 },
  { route: curve(163.3, 205.1, 227.7, 213, 292.1, 292.4), duration: 8000, delay: 300 },
  { route: curve(163.3, 205.1, 227.7, 213, 292.1, 292.4), duration: 8000, delay: 4300 },
  { route: curve(179.1, 265.8, 235.6, 246.6, 292.1, 292.4), duration: 5000, delay: 900 },
  { route: curve(292.1, 292.4, 332.8, 259, 373.5, 257.5), duration: 6000, delay: 1500 },
  { route: curve(292.1, 292.4, 332.8, 259, 373.5, 257.5), duration: 6000, delay: 4500 },
  { route: curve(292.1, 292.4, 334.9, 288.1, 377.6, 326.1), duration: 7000, delay: 2100 },
  { route: curve(373.5, 257.5, 280.8, 128.4, 188.1, 126.5), duration: 8000, delay: 2700 },
  { route: curve(373.5, 257.5, 280.8, 128.4, 188.1, 126.5), duration: 8000, delay: 6700 },
  { route: curve(36.8, 148.4, 164.5, 167.6, 292.1, 292.4), duration: 5000, delay: 3300 },
  { route: curve(53.3, 395.5, 116.2, 289.1, 179.1, 265.8), duration: 6000, delay: 3900 },
];

const pathOf = ([a, c, b]: Curve) => `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`;

/** Everything that stays still: links and node rings, in canvas units. */
function Scene({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}>
      {LINKS.map((link, i) => (
        <Path
          key={i}
          d={pathOf(link)}
          fill="none"
          stroke={CYAN_LIGHT}
          strokeOpacity={0.45}
          strokeWidth={0.7}
          strokeDasharray="1.5 9"
        />
      ))}

      {NODES.map((node, i) => (
        <Circle key={i} cx={node.x} cy={node.y} r={5} fill="none" stroke={CYAN} strokeOpacity={0.5} strokeWidth={0.7} />
      ))}

    </Svg>
  );
}

/** Ease-in-out, close to the SVG's `keySplines=".4 0 .6 1"`. */
function easeInOut(p: number) {
  'worklet';
  return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
}

/** A point on a quadratic curve. */
function along([a, c, b]: Curve, t: number): Point {
  'worklet';
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Fades in over the first 12% of a trip and out over the last 15%, so the jump back is hidden. */
function fade(p: number) {
  'worklet';
  if (p < 0.12) return p / 0.12;
  if (p > 0.85) return (1 - p) / 0.15;
  return 1;
}

function Packet({
  route,
  duration,
  delay,
  scale,
  time,
}: {
  route: Curve;
  duration: number;
  delay: number;
  /** Canvas units to points. */
  scale: number;
  time: SharedValue<number>;
}) {
  // A soft cyan halo around a pale core, at least a few points across on small screens.
  const size = Math.max(5, 6.4 * scale);
  const style = useAnimatedStyle(() => {
    const run = time.get() - delay;
    if (run < 0) return { opacity: 0 };
    const p = (run % duration) / duration;
    const at = along(route, easeInOut(p));
    return {
      opacity: fade(p),
      transform: [{ translateX: at.x * scale - size / 2 }, { translateY: at.y * scale - size / 2 }],
    };
  });

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size / 2 },
        { backgroundColor: 'rgba(34, 211, 238, 0.25)', alignItems: 'center', justifyContent: 'center' },
        style,
      ]}>
      <View style={{ width: size / 2, height: size / 2, borderRadius: size / 4, backgroundColor: PACKET_CORE }} />
    </Animated.View>
  );
}

/**
 * Running milliseconds, advanced per frame. It stops while the keyboard is on its way, so the
 * background doesn't slow it down (every update runs on the UI thread, which also focuses the input
 * and animates the keyboard): from when an input takes focus until the keyboard is fully shown, and
 * while it opens or closes. Once the keyboard is up, the packets carry on behind it. Never runs with
 * reduce motion.
 */
function usePausableTime(enabled: boolean) {
  const { input: focusedInput } = useReanimatedFocusedInput();
  const keyboardMoving = useSharedValue(false);
  const keyboardShown = useSharedValue(false);
  useGenericKeyboardHandler(
    {
      onStart: () => {
        'worklet';
        keyboardMoving.set(true);
      },
      onEnd: (event) => {
        'worklet';
        keyboardMoving.set(false);
        keyboardShown.set(event.progress > 0);
      },
    },
    [],
  );

  const time = useSharedValue(0);
  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (timeSincePreviousFrame === null || keyboardMoving.get()) return;
    if (focusedInput.get() !== null && !keyboardShown.get()) return; // focused, keyboard still coming
    // Capped, so a long gap (the app was in the background) doesn't jump every packet.
    time.set(time.get() + Math.min(timeSincePreviousFrame, 100));
  }, false);

  useEffect(() => {
    clock.setActive(enabled);
    return () => clock.setActive(false);
  }, [clock, enabled]);

  return time;
}

export function ThreatMapBackground() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const time = usePausableTime(!reduceMotion);

  // Cover the screen from the top, centred sideways (the SVG's `xMidYMin slice`).
  const scale = Math.max(width / CANVAS.width, height / CANVAS.height);
  const box = {
    position: 'absolute' as const,
    top: 0,
    left: (width - CANVAS.width * scale) / 2,
    width: CANVAS.width * scale,
    height: CANVAS.height * scale,
  };

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      // The picture's own bottom colour, so the screen below it carries on without a seam.
      className="bg-slate-50 dark:bg-[#050810]"
      style={StyleSheet.absoluteFill}>
      <View style={box}>
        <Image source={require('@/assets/backgrounds/threat-map.webp')} contentFit="cover" style={StyleSheet.absoluteFill} />
        <Scene width={box.width} height={box.height} />
        {reduceMotion
          ? null
          : PACKETS.map((packet, i) => <Packet key={i} {...packet} scale={scale} time={time} />)}
      </View>
      {/* The scene is dark. In the light theme a pale veil keeps it as a faint texture, so the dark
          text on top stays readable. */}
      <View className="bg-slate-50/85 dark:bg-transparent" style={StyleSheet.absoluteFill} />
    </View>
  );
}
