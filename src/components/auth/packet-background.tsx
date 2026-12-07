import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * Packets moving along a network of collection nodes behind the auth forms. The links and nodes are
 * still; packets travel along the links and fade in and out at each end, and the hub node carries
 * the accent colour. Each packet runs on its own UI-thread timing. Stops with reduce motion.
 */

type Point = { x: number; y: number };

type Packet = { from: number; to: number; delay: number; duration: number };

const NODE_COUNT = 30;
const LINKS_PER_NODE = 3;
const PACKET_COUNT = 11;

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

function Link({ from, to }: { from: Point; to: Point }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);

  return (
    <View
      className="absolute h-px bg-content-muted"
      style={{
        left: (from.x + to.x) / 2 - length / 2,
        top: (from.y + to.y) / 2,
        width: length,
        opacity: 0.11,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}

function Node({ point, hub }: { point: Point; hub: boolean }) {
  return (
    <View
      className={`absolute rounded-full ${hub ? 'size-2 bg-primary' : 'size-1.5 bg-content-muted'}`}
      style={{ left: point.x - (hub ? 4 : 3), top: point.y - (hub ? 4 : 3), opacity: hub ? 0.6 : 0.3 }}
    />
  );
}

function PacketDot({
  from,
  to,
  delay,
  duration,
}: {
  from: Point;
  to: Point;
  delay: number;
  duration: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(progress);
  }, [progress, delay, duration]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      left: from.x + (to.x - from.x) * p - 2,
      top: from.y + (to.y - from.y) * p - 2,
      // Fades in at the start and out at the end, so the jump back to the start is hidden.
      opacity: Math.sin(Math.PI * p) * 0.65,
    };
  });

  return <Animated.View className="absolute size-1 rounded-full bg-primary" style={style} />;
}

export function PacketBackground() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const { points, links, hub, packets } = useMemo(() => {
    const nodes = layoutNodes(width, height);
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

    return { points: nodes, links: edges, hub: hubIndex, packets: packetList };
  }, [width, height]);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}>
      {links.map(([a, b]) => (
        <Link key={`${a}-${b}`} from={points[a]} to={points[b]} />
      ))}
      {points.map((point, i) => (
        <Node key={i} point={point} hub={i === hub} />
      ))}
      {!reduceMotion &&
        packets.map((packet, i) => (
          <PacketDot
            key={i}
            from={points[packet.from]}
            to={points[packet.to]}
            delay={packet.delay}
            duration={packet.duration}
          />
        ))}
    </View>
  );
}
