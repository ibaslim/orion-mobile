import { GeoJSONSource, Layer, type GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { useRef, type ComponentProps } from 'react';
import { useCSSVariable } from 'uniwind';

import { FACILITY_TYPES } from '@/constants/facilities';
import { CLUSTER_MAX_ZOOM, MAP_FONT } from '@/constants/map';
import type { Facility } from '@/utils/facilities';

type CirclePaint = Extract<ComponentProps<typeof Layer>, { type: 'circle' }>['paint'];

/** Each type's colour, by the feature's `t`. A white ring keeps the darkest ones visible on the dark map. */
const POINT_PAINT = {
  'circle-color': ['match', ['get', 't'], ...FACILITY_TYPES.flatMap(({ key, color }) => [key, color]), '#a3a3a3'],
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 12, 8],
  'circle-stroke-color': '#ffffff',
  'circle-stroke-width': 1.2,
} as unknown as CirclePaint;

type SymbolLayout = Extract<ComponentProps<typeof Layer>, { type: 'symbol' }>['layout'];

const POINTS = ['get', 'point_count'];
/** The count in tenths of a thousand, rounded: 116 for 11,619. */
const TENTHS = ['round', ['/', POINTS, 100]];
/**
 * 950, 1.5k, 11.6k. Not the library's `point_count_abbreviated`, which reads "11.619000k" on Android.
 * Built from whole numbers only, so no further decimals can slip in.
 */
const CLUSTER_LABEL = [
  'step',
  POINTS,
  ['to-string', POINTS],
  1000,
  ['concat', ['floor', ['/', TENTHS, 10]], '.', ['%', TENTHS, 10], 'k'],
];
const CLUSTER_LAYOUT = {
  'text-field': CLUSTER_LABEL,
  'text-font': MAP_FONT,
  'text-size': 12,
  'text-allow-overlap': true,
} as unknown as SymbolLayout;

type FacilityLayerProps = {
  /** GeoJSON from `toGeoJson`. */
  data: string;
  selected?: Facility;
  /** A facility was tapped, by its index in the list, and how far down the map, in dp. */
  onSelect: (index: number, y: number) => void;
  /** A cluster was tapped: where it is, and the zoom at which it comes apart. */
  onCluster: (center: [number, number], zoom: number) => void;
};

/** The facilities on the map: a dot each in its type's colour, or a numbered circle where many are close. */
export function FacilityLayer({ data, selected, onSelect, onCluster }: FacilityLayerProps) {
  const source = useRef<GeoJSONSourceRef>(null);
  const [primary, onPrimary] = useCSSVariable(['--color-primary', '--color-on-primary']).map(String);

  const press: ComponentProps<typeof GeoJSONSource>['onPress'] = (event) => {
    // Or the map would take it too, as a tap beside everything.
    event.stopPropagation();
    const feature = event.nativeEvent.features[0];
    if (feature?.geometry.type !== 'Point') return;
    const { i, cluster_id: cluster } = feature.properties ?? {};
    if (typeof cluster !== 'number') {
      if (typeof i === 'number') onSelect(i, event.nativeEvent.point[1]);
      return;
    }
    const [lon, lat] = feature.geometry.coordinates;
    source.current
      ?.getClusterExpansionZoom(cluster)
      .then((zoom) => onCluster([lon, lat], zoom))
      // The points were replaced since the tap.
      .catch(() => undefined);
  };

  return (
    <>
      <GeoJSONSource
        id="facilities"
        ref={source}
        data={data}
        cluster
        clusterRadius={50}
        clusterMaxZoom={CLUSTER_MAX_ZOOM}
        onPress={press}>
        <Layer
          id="facility-clusters"
          type="circle"
          filter={['has', 'point_count']}
          paint={{
            'circle-color': primary,
            'circle-opacity': 0.9,
            'circle-radius': ['step', ['get', 'point_count'], 14, 100, 18, 1000, 23, 10000, 28],
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 1.5,
          }}
        />
        <Layer
          id="facility-cluster-counts"
          type="symbol"
          filter={['has', 'point_count']}
          layout={CLUSTER_LAYOUT}
          paint={{ 'text-color': onPrimary }}
        />
        <Layer id="facility-points" type="circle" filter={['!', ['has', 'point_count']]} paint={POINT_PAINT} />
      </GeoJSONSource>
      {selected ? (
        <GeoJSONSource
          id="facility-selected"
          data={{ type: 'Point', coordinates: [selected.lon, selected.lat] }}>
          <Layer
            id="facility-selected-ring"
            type="circle"
            paint={{
              'circle-radius': 14,
              'circle-color': primary,
              'circle-opacity': 0.2,
              'circle-stroke-color': primary,
              'circle-stroke-width': 2.5,
            }}
          />
        </GeoJSONSource>
      ) : null}
    </>
  );
}
