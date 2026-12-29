import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import WORLD_DOTS from '@/constants/world-dots.json';
import type { CountryLayer } from '@/types/insights';

/**
 * The Figma design's dotted world map. world-dots.json holds each country's dots as `row * COLUMNS +
 * column`: the design's own dots, given to the country under them (from the web's map, world.json).
 * A country too small for a dot took its neighbour's nearest one; a few islands have none.
 */
const COLUMNS = 76;
const ROWS = 34;
const PITCH = 4.289;
const RADIUS = 1.67;
const WIDTH = 2 * RADIUS + (COLUMNS - 1) * PITCH;
const HEIGHT = 2 * RADIUS + (ROWS - 1) * PITCH;
/** How far from a country's dot a tap still counts (dots are 4 dp apart, a finger is not). */
const TAP_REACH = 3 * PITCH;
/** One category turning into the next. The web takes 1100 ms; shorter here, as the phone draws both maps meanwhile. */
const FADE_MS = 450;

const DOTS = Object.entries(WORLD_DOTS as Record<string, number[]>);
const centre = (dot: number) => ({
  x: RADIUS + (dot % COLUMNS) * PITCH,
  y: RADIUS + Math.floor(dot / COLUMNS) * PITCH,
});

/**
 * Each country's dots as path data, made once. A dot is a line of almost no length, which its round
 * ends draw as a circle: far less to read and draw than 819 circle outlines at every change.
 */
const COUNTRY_PATHS = DOTS.map(([code, dots]): [string, string] => [
  code,
  dots
    .map((dot) => {
      const { x, y } = centre(dot);
      return `M${x.toFixed(1)} ${y.toFixed(1)}h.01`;
    })
    .join(''),
]);

/** The map's shades, from none to most. The legend uses the last five. */
export const MAP_SHADES = [
  '--color-map-empty',
  '--color-map-1',
  '--color-map-2',
  '--color-map-3',
  '--color-map-4',
  '--color-map-5',
];

/** One path per shade: six shapes to draw instead of 819. */
function shadePaths(layer: CountryLayer | undefined): string[] {
  const counts = layer?.countries ?? [];
  const steps = MAP_SHADES.length - 1;
  // By rank, as on the web: each shade covers a fifth of the countries, or one leader would leave the rest pale.
  const ranked = [...counts].sort((a, b) => a.count - b.count).map(({ count }) => count);
  const shadeOf = new Map(
    counts.map(({ code, count }) => [
      code,
      Math.ceil(((ranked.lastIndexOf(count) + 1) / ranked.length) * steps),
    ]),
  );
  const paths = MAP_SHADES.map(() => '');
  for (const [code, path] of COUNTRY_PATHS) paths[shadeOf.get(code) ?? 0] += path;
  return paths;
}

type DotsProps = { layer: CountryLayer | undefined; fade: boolean; onShown: () => void };

function Dots({ layer, fade, onShown }: DotsProps) {
  const colors = useCSSVariable(MAP_SHADES);
  const opacity = useSharedValue(fade ? 0 : 1);
  useEffect(() => {
    if (!fade) return;
    opacity.set(withTiming(1, { duration: FADE_MS, easing: Easing.inOut(Easing.cubic) }));
    const timer = setTimeout(onShown, FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [fade, onShown, opacity]);
  const motion = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    // Kept as a picture on the graphics chip, so fading and scrolling don't draw the dots again.
    <Animated.View
      renderToHardwareTextureAndroid
      style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, motion]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {shadePaths(layer).map((d, shade) => (d ? <Path key={shade} d={d} stroke={String(colors[shade])} strokeWidth={2 * RADIUS} strokeLinecap="round" /> : null))}
      </Svg>
    </Animated.View>
  );
}

type CountryMapProps = {
  layer: CountryLayer | undefined;
  /** What the map says to a screen reader. The list under it has the figures. */
  label: string;
  /** Called with the country tapped. Only countries with records can be. */
  onSelect?: (code: string) => void;
};

/** Where a category's records come from. A new category fades in over the last one. */
export function CountryMap({ layer, label, onSelect }: CountryMapProps) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  // The new map covers every dot of the old one, which stays under it while it fades in.
  const [stack, setStack] = useState([{ id: 0, layer }]);
  const top = stack[stack.length - 1];
  if (top.layer !== layer) setStack([top, { id: top.id + 1, layer }]);
  /** The old map is covered: take it down. */
  const dropOld = useCallback(() => setStack((current) => current.slice(-1)), []);

  const select = (tapX: number, tapY: number) => {
    if (!width || !layer) return;
    const scale = WIDTH / width;
    const known = new Set(layer.countries.map(({ code }) => code));
    let nearest = { code: '', distance: TAP_REACH };
    for (const [code, dots] of DOTS) {
      if (!known.has(code)) continue;
      for (const dot of dots) {
        const { x, y } = centre(dot);
        const distance = Math.hypot(x - tapX * scale, y - tapY * scale);
        if (distance < nearest.distance) nearest = { code, distance };
      }
    }
    if (nearest.code) onSelect?.(nearest.code);
  };

  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel={label}
      disabled={!onSelect}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onPress={(event) => select(event.nativeEvent.locationX, event.nativeEvent.locationY)}
      style={{ aspectRatio: WIDTH / HEIGHT }}>
      {/* The tap has to land on the Pressable itself for its position to be the map's. */}
      <View pointerEvents="none" className="flex-1">
        {stack.map((item) => (
          <Dots key={item.id} layer={item.layer} fade={item.id > 0 && !reduceMotion} onShown={dropOld} />
        ))}
      </View>
    </Pressable>
  );
}
