import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
  type AnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { NodeMark } from '@/components/cti/node-mark';
import { ZoomButtons } from '@/components/geo/zoom-buttons';
import { Text } from '@/components/ui/text';
import { LABEL_HEIGHT, LABEL_WIDTH, NODE_SIZE } from '@/constants/cti-graph';
import { EASE_OUT } from '@/constants/motion';
import { neighbours, type CtiGraph, type GraphLink, type GraphNode } from '@/utils/cti-graph';
import { layoutGraph, type GraphLayout, type Spot } from '@/utils/graph-layout';

const CLOSEST = 3;
/** What a tap on a zoom button multiplies the zoom by. */
const ZOOM_STEP = 1.5;
const MOVE_MS = 280;
/** With more nodes than this, a node has its icon only once its label shows: icons are half of the work of drawing. */
const CROWDED = 60;
/** Labels come and go at these steps between the first zoom and the closest. */
const LABEL_STEPS = 8;
/** Nodes are drawn at least this share of their size, however crowded. */
const SMALLEST = 0.55;
/** Free of nodes at the bottom, where the counts are, and at the sides. */
const FOOT = 72;
const SIDE = 20;
/** Each node's box, with the node in the middle of it. */
const BOX = LABEL_WIDTH;

type Steady = AnimatedStyle<{ transform: { scale: number }[] }>;

/** A line is a thin view turned into place: it stays sharp at any zoom, and costs less than a picture. */
const Link = memo(function Link({ from, to, layout, on }: { from: Spot; to: Spot; layout: GraphLayout; on: boolean }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return (
    <View
      style={{
        position: 'absolute',
        left: layout.width / 2 + (from.x + to.x) / 2 - length / 2,
        top: layout.height / 2 + (from.y + to.y) / 2 - 0.5,
        width: length,
        height: 1,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
      className={on ? 'bg-primary' : 'bg-content-muted'}
    />
  );
});

type NodeProps = {
  node: GraphNode;
  spot: Spot;
  layout: GraphLayout;
  /** Keeps it the same size at any zoom with room for it. */
  steady: Steady;
  labelled: boolean;
  /** Without its icon. */
  plain: boolean;
  /** Ringed in the accent colour: what the graph is about, or the one that is open. */
  ringed: boolean;
  /** Left out in the layer over the others, where a tap goes through to the node itself. */
  onPress?: (node: GraphNode) => void;
};

const Node = memo(function Node({ node, spot, layout, steady, labelled, plain, ringed, onPress }: NodeProps) {
  const size = NODE_SIZE[node.kind];
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        {
          position: 'absolute',
          left: layout.width / 2 + spot.x - BOX / 2,
          top: layout.height / 2 + spot.y - BOX / 2,
          width: BOX,
          height: BOX,
          alignItems: 'center',
          justifyContent: 'center',
        },
        steady,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={node.name}
        hitSlop={(44 - size) / 2}
        onPress={onPress && (() => onPress(node))}
        // The page's colour around it keeps the lines off it.
        className={`rounded-full border-2 bg-page active:opacity-70 ${ringed ? 'border-primary' : 'border-page'}`}>
        <NodeMark node={node} size={size} plain={plain} />
      </Pressable>
      {labelled ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: BOX / 2 + size / 2 + 3, width: LABEL_WIDTH, height: LABEL_HEIGHT }}>
          <Text
            numberOfLines={2}
            ellipsizeMode={node.kind === 'entity' ? 'middle' : 'tail'}
            maxFontSizeMultiplier={1.2}
            className={`text-center text-[11px] leading-[13px] ${node.kind === 'report' ? 'text-content-muted' : 'font-semibold text-content'}`}>
            {node.name}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

type LayerProps = {
  nodes: readonly GraphNode[];
  links: readonly GraphLink[];
  layout: GraphLayout;
  steady: Steady;
  /** Fades the lines as they get thicker, closer up. */
  faint: AnimatedStyle<{ opacity: number }>;
  /** The labels with room at this zoom are shown. */
  zoom: number;
  firstZoom: number;
  /** From the middle of the screen to its side, in dp. */
  edge: number;
  ringed?: string;
  /** The lines in the accent colour. */
  on?: boolean;
  onPress?: (node: GraphNode) => void;
};

/** Nodes over their lines. Memoised, so that tapping a node leaves the whole graph as it is. */
const Layer = memo(function Layer({ nodes, links, layout, steady, faint, zoom, firstZoom, edge, ringed, on = false, onPress }: LayerProps) {
  const crowded = nodes.length > CROWDED;
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, faint]}>
        {links.map(({ from, to }) => {
          const a = layout.spots.get(from);
          const b = layout.spots.get(to);
          return a && b ? <Link key={`${from} ${to}`} from={a} to={b} layout={layout} on={on} /> : null;
        })}
      </Animated.View>
      {nodes.map((node) => {
        const spot = layout.spots.get(node.id);
        if (!spot) return null;
        // At the first zoom the whole graph is on the screen, and a label past its edge would be cut off.
        const cut = zoom < firstZoom * 1.1 && Math.abs(spot.x) * firstZoom + spot.wide / 2 > edge;
        const labelled = node.id === ringed || (spot.labelFrom <= zoom && !cut);
        return (
          <Node
            key={node.id}
            node={node}
            spot={spot}
            layout={layout}
            steady={steady}
            labelled={labelled}
            plain={crowded && !labelled && node.kind !== 'category'}
            ringed={node.id === ringed}
            onPress={onPress}
          />
        );
      })}
    </>
  );
});

type GraphCanvasProps = {
  /** Give another graph another `key`: its layout is worked out once. */
  graph: CtiGraph;
  /** The space it is drawn in, in dp. */
  frame: { width: number; height: number };
  selected?: GraphNode;
  onSelect: (node: GraphNode | undefined) => void;
};

/** The graph, to drag and pinch. Tapping a node shows what it is linked to and fades the rest. */
export function GraphCanvas({ graph, frame, selected, onSelect }: GraphCanvasProps) {
  const [layout] = useState(() => layoutGraph(graph, (frame.height - FOOT - SIDE) / (frame.width - 2 * SIDE)));
  const start = Math.min((frame.width - 2 * SIDE) / layout.width, (frame.height - FOOT - SIDE) / layout.height, 1.4);
  const furthest = start * 0.8;
  const closest = Math.max(CLOSEST, start * 2);

  const zoom = useSharedValue(start);
  const x = useSharedValue(0);
  const y = useSharedValue((SIDE - FOOT) / 2);
  const [end, setEnd] = useState<'closest' | 'furthest'>();
  useAnimatedReaction(
    () => (zoom.get() >= closest - 0.01 ? 'closest' : zoom.get() <= furthest + 0.001 ? 'furthest' : undefined),
    (now, before) => {
      if (now !== before) scheduleOnRN(setEnd, now);
    },
  );

  /** The step the zoom has reached, from none. A label can be a little early, so none is missed for a pixel. */
  const [step, setStep] = useState(0);
  const growth = (closest / start) ** (1 / LABEL_STEPS);
  useAnimatedReaction(
    () => Math.max(-1, Math.floor(Math.log(zoom.get() / start) / Math.log(growth) + 0.01)),
    (now, before) => {
      if (now !== before && before !== null) scheduleOnRN(setStep, now);
    },
  );

  const halfWidth = layout.width / 2;
  const halfHeight = layout.height / 2;
  /** Its edge goes no further than the middle, so the graph can't be lost. */
  const pan = usePanGesture({
    minDistance: 6,
    averageTouches: true,
    onUpdate: (event) => {
      'worklet';
      const wide = halfWidth * zoom.get();
      const high = halfHeight * zoom.get();
      x.set(Math.min(Math.max(x.get() + event.changeX, -wide), wide));
      y.set(Math.min(Math.max(y.get() + event.changeY, -high), high));
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      const wide = halfWidth * zoom.get();
      const high = halfHeight * zoom.get();
      x.set(withDecay({ velocity: event.velocityX, clamp: [-wide, wide], deceleration: 0.994 }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [-high, high], deceleration: 0.994 }));
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      'worklet';
      const from = zoom.get();
      const to = Math.min(Math.max(from * event.scaleChange, furthest), closest);
      // What is between the fingers stays there.
      const focusX = event.focalX - frame.width / 2;
      const focusY = event.focalY - frame.height / 2;
      x.set(focusX - ((focusX - x.get()) * to) / from);
      y.set(focusY - ((focusY - y.get()) * to) / from);
      zoom.set(to);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  const board = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() }],
  }));
  const { roomy } = layout;
  const steady = useAnimatedStyle(() => ({
    transform: [{ scale: Math.min(1, Math.max(zoom.get() / roomy, SMALLEST)) / zoom.get() }],
  }));

  const faint = useAnimatedStyle(() => ({ opacity: Math.min(0.45, 0.42 / Math.max(zoom.get(), 1)) }));
  const bright = useAnimatedStyle(() => ({ opacity: Math.min(1, 1.2 / Math.max(zoom.get(), 1)) }));

  const moveTo = (nextX: number, nextY: number, nextZoom: number) => {
    const timing = { duration: MOVE_MS, easing: EASE_OUT };
    x.set(withTiming(nextX, timing));
    y.set(withTiming(nextY, timing));
    zoom.set(withTiming(nextZoom, timing));
  };
  const zoomBy = (steps: number) => {
    const from = zoom.get();
    const to = Math.min(Math.max(from * ZOOM_STEP ** steps, furthest), closest);
    // All the way out is the whole graph again, wherever it was dragged.
    if (to <= start) moveTo(0, (SIDE - FOOT) / 2, to);
    else moveTo((x.get() * to) / from, (y.get() * to) / from, to);
  };
  const press = (node: GraphNode) => {
    onSelect(node);
    const spot = layout.spots.get(node.id);
    if (!spot) return;
    // Its card covers the lower part.
    const high = y.get() + spot.y * zoom.get();
    if (high > -frame.height * 0.05) moveTo(x.get(), y.get() - high - frame.height * 0.2, zoom.get());
  };

  const linked = selected && new Set([selected.id, ...(neighbours(graph.links).get(selected.id) ?? [])]);
  /** The tapped node and what it is linked to stand out, unless that is everything. */
  const lit =
    selected && linked && linked.size < graph.nodes.length
      ? {
          nodes: graph.nodes.filter(({ id }) => linked.has(id)),
          links: graph.links.filter(({ from, to }) => from === selected.id || to === selected.id),
        }
      : undefined;
  const middle = graph.roots.length === 1 ? graph.roots[0] : undefined;
  const reached = start * growth ** step * 1.02;

  return (
    <>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} className="flex-1">
          <Pressable accessible={false} onPress={() => onSelect(undefined)} className="absolute inset-0" />
          <Animated.View
            pointerEvents="box-none"
            style={[
              {
                position: 'absolute',
                left: frame.width / 2 - halfWidth,
                top: frame.height / 2 - halfHeight,
                width: layout.width,
                height: layout.height,
              },
              board,
            ]}>
            <View pointerEvents="box-none" className={`absolute inset-0 ${lit ? 'opacity-25' : ''}`}>
              <Layer
                nodes={graph.nodes}
                links={graph.links}
                layout={layout}
                steady={steady}
                faint={faint}
                zoom={reached}
                firstZoom={start}
                edge={frame.width / 2}
                ringed={middle}
                onPress={press}
              />
            </View>
            {selected ? (
              <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                className="absolute inset-0">
                <Layer
                  nodes={lit?.nodes ?? [selected]}
                  links={lit?.links ?? []}
                  layout={layout}
                  steady={steady}
                  faint={bright}
                  zoom={reached}
                  firstZoom={start}
                  edge={frame.width / 2}
                  ringed={selected.id}
                  on
                />
              </View>
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>
      <View pointerEvents="box-none" className="absolute right-3 top-3">
        <ZoomButtons atClosest={end === 'closest'} atFurthest={end === 'furthest'} onZoom={zoomBy} />
      </View>
    </>
  );
}
