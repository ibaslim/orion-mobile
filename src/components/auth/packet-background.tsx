import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useGenericKeyboardHandler, useReanimatedFocusedInput } from 'react-native-keyboard-controller';

/**
 * Packets moving along a network of collection nodes behind the auth forms. The nodes drift slowly
 * around their places, the links stretch to stay attached, and packets travel along the links,
 * fading in and out at each end. The hub node carries the accent colour.
 *
 * One clock drives the drift: each node moves on a loop of whole cycles per `DRIFT_CYCLE_MS`, so the
 * clock can wrap from 1 to 0 without a jump. Everything moves by transform on the UI thread, never
 * by layout. Reduce motion keeps the network still and hides the packets.
 */

type Point = { x: number; y: number };

/** How a node drifts: amplitude, whole loops per cycle, and phase, on each axis. */
type Drift = { ax: number; ay: number; fx: number; fy: number; px: number; py: number };

type Packet = { from: number; to: number; delay: number; duration: number };

// Each node, link and packet is one animated view: about 80 in all at these counts. Raise them with
// care on slower Android phones.
const NODE_COUNT = 24;
const LINKS_PER_NODE = 3;
const PACKET_COUNT = 18;

/** One full drift loop. */
const DRIFT_CYCLE_MS = 90_000;
/** Furthest a node moves from its place, in points. Nodes then move at roughly 2–8 points a second. */
const DRIFT_MIN = 30;
const DRIFT_MAX = 60;

/** How often the drift moves the network: about 15 times a second. */
const DRIFT_STEP_MS = 66;
/** The most the drift clock moves in one frame, so it never jumps after a stall. */
const MAX_FRAME_STEP_MS = 100;

const TAU = Math.PI * 2;

/** Small seeded PRNG, so the layout is the same on every render. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function layoutNodes(width: number, height: number): Point[] {
  const random = seededRandom(42);
  return Array.from({ length: NODE_COUNT }, () => ({
    x: width * (0.06 + random() * 0.88),
    y: height * (0.06 + random() * 0.88),
  }));
}

function makeDrifts(): Drift[] {
  const random = seededRandom(11);
  const amplitude = () => DRIFT_MIN + random() * (DRIFT_MAX - DRIFT_MIN);
  // Whole loops (1–2) per cycle, so every node is back at its start when the clock wraps.
  const loops = () => 1 + Math.floor(random() * 2);
  return Array.from({ length: NODE_COUNT }, () => ({
    ax: amplitude(),
    ay: amplitude(),
    fx: loops(),
    fy: loops(),
    px: random(),
    py: random(),
  }));
}

/** Where a node is at clock time `t` (0–1). */
function nodeAt(point: Point, drift: Drift, t: number): Point {
  'worklet';
  return {
    x: point.x + drift.ax * Math.sin(TAU * (drift.fx * t + drift.px)),
    y: point.y + drift.ay * Math.sin(TAU * (drift.fy * t + drift.py)),
  };
}

/** Each node links to its nearest neighbours, so the network reads as connected. */
function nearestLinks(points: Point[], perNode: number): [number, number][] {
  const seen = new Set<string>();
  const links: [number, number][] = [];

  points.forEach((from, i) => {
    points
      .map((to, j) => ({ j, distance: (from.x - to.x) ** 2 + (from.y - to.y) ** 2 }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, perNode)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        links.push([Math.min(i, j), Math.max(i, j)]);
      });
  });

  return links;
}

type Anchor = { point: Point; drift: Drift };

/**
 * A hairline between two drifting nodes. It is laid out once at its resting length, then moved,
 * turned and stretched by transform to follow both ends.
 */
function Link({ from, to, clock }: { from: Anchor; to: Anchor; clock: SharedValue<number> }) {
  const rest = Math.max(1, Math.hypot(to.point.x - from.point.x, to.point.y - from.point.y));

  const style = useAnimatedStyle(() => {
    const t = clock.get();
    const a = nodeAt(from.point, from.drift, t);
    const b = nodeAt(to.point, to.drift, t);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return {
      transform: [
        // The view's centre starts at (rest / 2, 0): move it to the link's midpoint.
        { translateX: (a.x + b.x) / 2 - rest / 2 },
        { translateY: (a.y + b.y) / 2 },
        { rotate: `${Math.atan2(dy, dx)}rad` },
        { scaleX: Math.hypot(dx, dy) / rest },
      ],
    };
  });

  return (
    <Animated.View
      className="absolute h-px bg-content-muted"
      style={[{ left: 0, top: 0, width: rest, opacity: 0.11 }, style]}
    />
  );
}

function Node({ anchor, hub, clock }: { anchor: Anchor; hub: boolean; clock: SharedValue<number> }) {
  const radius = hub ? 4 : 3;
  const style = useAnimatedStyle(() => {
    const at = nodeAt(anchor.point, anchor.drift, clock.get());
    return { transform: [{ translateX: at.x - radius }, { translateY: at.y - radius }] };
  });

  return (
    <Animated.View
      className={`absolute rounded-full ${hub ? 'size-2 bg-primary' : 'size-1.5 bg-content-muted'}`}
      style={[{ left: 0, top: 0, opacity: hub ? 0.6 : 0.3 }, style]}
    />
  );
}

function PacketDot({
  from,
  to,
  clock,
  time,
  delay,
  duration,
}: {
  from: Anchor;
  to: Anchor;
  clock: SharedValue<number>;
  /** Running milliseconds; stops while the background is paused, and the packet with it. */
  time: SharedValue<number>;
  delay: number;
  duration: number;
}) {
  const style = useAnimatedStyle(() => {
    const run = time.get() - delay;
    if (run < 0) return { opacity: 0 };
    // 0 → 1 along the link, then again from the start.
    const p = (run % duration) / duration;
    const t = clock.get();
    // Follows the link as both of its ends drift.
    const a = nodeAt(from.point, from.drift, t);
    const b = nodeAt(to.point, to.drift, t);
    return {
      transform: [{ translateX: a.x + (b.x - a.x) * p - 2 }, { translateY: a.y + (b.y - a.y) * p - 2 }],
      // Fades in at the start and out at the end, so the jump back to the start is hidden.
      opacity: Math.sin(Math.PI * p) * 0.65,
    };
  });

  return <Animated.View className="absolute size-1 rounded-full bg-primary" style={[{ left: 0, top: 0 }, style]} />;
}

export function PacketBackground() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const { anchors, links, hub, packets } = useMemo(() => {
    const nodes = layoutNodes(width, height);
    const drifts = makeDrifts();
    const edges = nearestLinks(nodes, LINKS_PER_NODE);
    const hubIndex = nodes.reduce(
      (best, point, i) => {
        const distance = (point.x - width / 2) ** 2 + (point.y - height * 0.3) ** 2;
        return distance < best.distance ? { index: i, distance } : best;
      },
      { index: 0, distance: Infinity },
    ).index;

    const random = seededRandom(7);
    const packetList: Packet[] = Array.from({ length: PACKET_COUNT }, () => {
      const [a, b] = edges[Math.floor(random() * edges.length)];
      const forward = random() < 0.5;
      return {
        from: forward ? a : b,
        to: forward ? b : a,
        delay: Math.floor(random() * 4000),
        duration: 2600 + Math.floor(random() * 1600),
      };
    });

    return {
      anchors: nodes.map((point, i) => ({ point, drift: drifts[i] })),
      links: edges,
      hub: hubIndex,
      packets: packetList,
    };
  }, [width, height]);

  // Motion pauses while the keyboard is on its way, so it doesn't slow it down: every update of the
  // background runs on the UI thread, which also has to focus the input and animate the keyboard.
  // - From the moment an input takes focus (before the keyboard is even asked for) until the
  //   keyboard is fully shown. `input` is set on the UI thread on focus and cleared on blur.
  // - While the keyboard is opening or closing.
  // Once the keyboard is up, motion carries on behind it. Moving focus to another field while the
  // keyboard is already shown doesn't pause anything.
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

  // Two clocks, advanced per frame rather than by repeating timings, so both can pause and carry on
  // from the same place. Nothing changes while paused, so the background then does no work at all.
  // `time`: running milliseconds for the packets, every frame.
  const time = useSharedValue(0);
  // `clock`: 0 → 1 once per drift cycle, wrapping. It only moves every DRIFT_STEP_MS, since each move
  // re-renders every node and link; the drift is slow enough (under a point per step) that 15 steps
  // a second still looks smooth.
  const clock = useSharedValue(0);
  const pending = useSharedValue(0);
  const motion = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (timeSincePreviousFrame === null || keyboardMoving.get()) return;
    if (focusedInput.get() !== null && !keyboardShown.get()) return; // focused, keyboard still coming
    // Capped, so a long gap (the app was in the background) doesn't jump the network.
    const frame = Math.min(timeSincePreviousFrame, MAX_FRAME_STEP_MS);
    time.set(time.get() + frame);
    const elapsed = pending.get() + frame;
    if (elapsed < DRIFT_STEP_MS) {
      pending.set(elapsed);
      return;
    }
    pending.set(0);
    clock.set((clock.get() + elapsed / DRIFT_CYCLE_MS) % 1);
  }, false);
  // Reduce motion: never started, so nodes stay in place (and packets are not drawn).
  useEffect(() => {
    motion.setActive(!reduceMotion);
    return () => motion.setActive(false);
  }, [motion, reduceMotion]);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}>
      {links.map(([a, b]) => (
        <Link key={`${a}-${b}`} from={anchors[a]} to={anchors[b]} clock={clock} />
      ))}
      {anchors.map((anchor, i) => (
        <Node key={i} anchor={anchor} hub={i === hub} clock={clock} />
      ))}
      {!reduceMotion &&
        packets.map((packet, i) => (
          <PacketDot
            key={i}
            from={anchors[packet.from]}
            to={anchors[packet.to]}
            clock={clock}
            time={time}
            delay={packet.delay}
            duration={packet.duration}
          />
        ))}
    </View>
  );
}
