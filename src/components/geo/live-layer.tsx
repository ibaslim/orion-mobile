import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { ComponentProps } from 'react';
import { useCSSVariable } from 'uniwind';

import { MARKER_OUTLINE } from '@/constants/live-tracking';
import { useNow } from '@/hooks/use-live-tracking';
import { flightPath, liveGeoJson, positionAt, type LiveItem, type LiveKind } from '@/utils/live-tracking';

type LayerProps = ComponentProps<typeof Layer>;
type SymbolProps = Extract<LayerProps, { type: 'symbol' }>;

/** From scripts/generate-map-icons.js: one picture each, coloured by the layer. */
const IMAGES = {
  planes: { source: require('@/assets/map/plane.png'), sdf: true },
  ships: { source: require('@/assets/map/ship.png'), sdf: true },
};

const MARKER_PAINT = {
  'icon-color': ['to-color', ['get', 'c']],
  'icon-halo-color': MARKER_OUTLINE,
  'icon-halo-width': 1,
} as unknown as SymbolProps['paint'];

/** Past this many in view, those that would overlap are left out until the map is closer. */
const CROWD = 600;

const markerLayout = (kind: LiveKind, crowded: boolean) =>
  ({
    'icon-image': kind,
    'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 8, 1, 14, 1.4],
    'icon-rotate': ['get', 'r'],
    'icon-rotation-alignment': 'map',
    // As a list: a single number, though allowed, crashes the library on Android.
    'icon-padding': [0, 0, 0, 0],
    'icon-allow-overlap': !crowded,
    // Place names stay where they are as markers pass over them.
    'icon-ignore-placement': !crowded,
    // The selected one is placed first, so it is never left out.
    'symbol-sort-key': ['-', 1, ['get', 's']],
  }) as unknown as SymbolProps['layout'];

/** The markers' pictures, once for the whole map. */
export function LiveImages() {
  return <Images images={IMAGES} />;
}

type LiveLayerProps = {
  kind: LiveKind;
  items: readonly LiveItem[];
  selected?: LiveItem;
  /** The selected plane's details, for the path it flew. */
  details: Readonly<Record<string, unknown>> | null;
  /** Close enough to see them move, so they go on between two answers. */
  moving: boolean;
  /** A marker was tapped, and how far down the map, in dp. */
  onSelect: (item: LiveItem, y: number) => void;
};

/** Planes or ships on the map, each turned the way it is going. */
export function LiveLayer({ kind, items, selected, details, moving, onSelect }: LiveLayerProps) {
  const primary = String(useCSSVariable('--color-primary'));
  const now = useNow(moving);
  // One that has left the feed or the area stays while its card is open.
  const shown = selected && !items.some(({ id }) => id === selected.id) ? [...items, selected] : items;
  const path = selected && details ? flightPath(details, positionAt(selected, now)) : null;

  return (
    <>
      {path ? (
        <GeoJSONSource id={`${kind}-path`} data={{ type: 'LineString', coordinates: path }}>
          <Layer
            id={`${kind}-path-line`}
            type="line"
            paint={{ 'line-color': primary, 'line-width': 3, 'line-dasharray': [2, 1.5] }}
          />
        </GeoJSONSource>
      ) : null}
      <GeoJSONSource
        id={kind}
        data={liveGeoJson(kind, shown, now, selected?.id)}
        onPress={(event) => {
          // Or the map would take it too, as a tap beside everything.
          event.stopPropagation();
          const id = event.nativeEvent.features[0]?.properties?.i;
          const item = shown.find((one) => one.id === id);
          if (item) onSelect(item, event.nativeEvent.point[1]);
        }}>
        <Layer
          id={`${kind}-selected`}
          type="circle"
          filter={['==', ['get', 's'], 1]}
          paint={{
            'circle-radius': 20,
            'circle-color': primary,
            'circle-opacity': 0.2,
            'circle-stroke-color': primary,
            'circle-stroke-width': 2.5,
          }}
        />
        <Layer id={`${kind}-markers`} type="symbol" layout={markerLayout(kind, shown.length > CROWD)} paint={MARKER_PAINT} />
      </GeoJSONSource>
    </>
  );
}
