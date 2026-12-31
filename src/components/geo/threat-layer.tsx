import { GeoJSONSource, Images, Layer, type GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { useRef, type ComponentProps } from 'react';
import { useCSSVariable } from 'uniwind';

import { CLUSTER_MAX_ZOOM, MAP_FONT } from '@/constants/map';
import { MIXED_COLOR, THREAT_CATEGORIES, THREAT_INK } from '@/constants/threat-intel';
import { linksGeoJson, threatGeoJson, type ThreatLink, type ThreatPlace } from '@/utils/threat-intel';

type LayerProps = ComponentProps<typeof Layer>;
type CirclePaint = Extract<LayerProps, { type: 'circle' }>['paint'];
type SymbolProps = Extract<LayerProps, { type: 'symbol' }>;

/** From scripts/generate-map-icons.js, in the order of THREAT_CATEGORIES. */
const PICTURES = [
  require('@/assets/map/threat-leak.png'),
  require('@/assets/map/threat-tracking.png'),
  require('@/assets/map/threat-news.png'),
  require('@/assets/map/threat-exploit.png'),
  require('@/assets/map/threat-defacement.png'),
  require('@/assets/map/threat-chat.png'),
  require('@/assets/map/threat-social.png'),
  require('@/assets/map/threat-generic.png'),
  require('@/assets/map/threat-market.png'),
];
const MIXED_PICTURE = 'threat-mixed';
const IMAGES = Object.fromEntries([
  ...PICTURES.map((source, index) => [`threat-${index}`, { source, sdf: true }]),
  [MIXED_PICTURE, { source: require('@/assets/map/threat-mixed.png'), sdf: true }],
]);

/** What a marker shows for each kind, and when several are there: on a place and on a cluster alike. */
const byKind = (values: readonly string[], mixed: string) => [
  'case',
  ['==', ['get', 'lo'], ['get', 'hi']],
  ['match', ['get', 'lo'], ...values.flatMap((value, index) => [index, value]), mixed],
  mixed,
];

const total = (name: string, operator: string) => [[operator, ['accumulated'], ['get', name]], ['get', name]];
/** A cluster's records are added up, and it keeps the first and last kind in it. */
const CLUSTER_PROPERTIES = {
  n: total('n', '+'),
  lo: total('lo', 'min'),
  hi: total('hi', 'max'),
} as unknown as ComponentProps<typeof GeoJSONSource>['clusterProperties'];

const MARKER_PAINT = {
  'circle-color': byKind(THREAT_CATEGORIES.map(({ color }) => color), MIXED_COLOR),
  'circle-radius': ['step', ['get', 'n'], 13, 10, 15, 100, 18],
  'circle-stroke-color': THREAT_INK,
  'circle-stroke-width': 1.5,
} as unknown as CirclePaint;

const ICON_LAYOUT = {
  'icon-image': byKind(PICTURES.map((_, index) => `threat-${index}`), MIXED_PICTURE),
  // The picture is 24 wide inside its margin: 16 on the map.
  'icon-size': 0.66,
  'icon-allow-overlap': true,
  'icon-ignore-placement': true,
} as unknown as SymbolProps['layout'];

/** The number of records, beside the marker, when there are more than one. */
const COUNT_LAYOUT = {
  'text-field': ['case', ['>', ['get', 'n'], 999], '999+', ['to-string', ['get', 'n']]],
  'text-font': MAP_FONT,
  'text-size': 12,
  'text-anchor': 'left',
  'text-offset': [1.15, -0.9],
  'text-allow-overlap': true,
  'text-ignore-placement': true,
} as unknown as SymbolProps['layout'];

/** The markers' pictures, once for the whole map. */
export function ThreatImages() {
  return <Images images={IMAGES} />;
}

type ThreatLayerProps = {
  places: readonly ThreatPlace[];
  /** Lines between places the same group has leaked from. */
  links: readonly ThreatLink[];
  selected?: ThreatPlace;
  selectedLink?: ThreatLink;
  /** A place was tapped, and how far down the map, in dp. */
  onSelect: (place: ThreatPlace, y: number) => void;
  onSelectLink: (link: ThreatLink) => void;
  /** A cluster was tapped: where it is, and the zoom at which it comes apart. */
  onCluster: (center: [number, number], zoom: number) => void;
};

/** Threat intel on the map: a marker for each place, in its kind's colour, and how many records are there. */
export function ThreatLayer({
  places,
  links,
  selected,
  selectedLink,
  onSelect,
  onSelectLink,
  onCluster,
}: ThreatLayerProps) {
  const source = useRef<GeoJSONSourceRef>(null);
  const [primary, content, page] = useCSSVariable(['--color-primary', '--color-content', '--color-page']).map(String);

  const press: ComponentProps<typeof GeoJSONSource>['onPress'] = (event) => {
    // Or the map would take it too, as a tap beside everything.
    event.stopPropagation();
    const feature = event.nativeEvent.features[0];
    if (feature?.geometry.type !== 'Point') return;
    const { i, cluster_id: cluster } = feature.properties ?? {};
    if (typeof cluster !== 'number') {
      const place = typeof i === 'number' ? places[i] : undefined;
      if (place) onSelect(place, event.nativeEvent.point[1]);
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
        id="threat-links"
        data={linksGeoJson(links)}
        onPress={(event) => {
          event.stopPropagation();
          const link = links[Number(event.nativeEvent.features[0]?.properties?.i)];
          if (link) onSelectLink(link);
        }}>
        <Layer
          id="threat-links-line"
          type="line"
          paint={{
            'line-color': THREAT_CATEGORIES[0].color,
            'line-width': 1.5,
            'line-opacity': 0.7,
            'line-dasharray': [3, 3],
          }}
        />
      </GeoJSONSource>
      {/* These two are always there: one added later would be drawn over the markers. */}
      <GeoJSONSource id="threat-link-selected" data={linksGeoJson(selectedLink ? [selectedLink] : [])}>
        <Layer id="threat-link-selected-line" type="line" paint={{ 'line-color': primary, 'line-width': 3 }} />
      </GeoJSONSource>
      <GeoJSONSource id="threat-selected" data={threatGeoJson(selected ? [selected] : [])}>
        <Layer
          id="threat-selected-ring"
          type="circle"
          paint={{
            'circle-radius': 22,
            'circle-color': primary,
            'circle-opacity': 0.2,
            'circle-stroke-color': primary,
            'circle-stroke-width': 2.5,
          }}
        />
      </GeoJSONSource>
      <GeoJSONSource
        id="threats"
        ref={source}
        data={threatGeoJson(places)}
        cluster
        clusterRadius={45}
        clusterMaxZoom={CLUSTER_MAX_ZOOM}
        clusterProperties={CLUSTER_PROPERTIES}
        onPress={press}>
        <Layer id="threat-markers" type="circle" paint={MARKER_PAINT} />
        <Layer id="threat-icons" type="symbol" layout={ICON_LAYOUT} paint={{ 'icon-color': THREAT_INK }} />
        <Layer
          id="threat-counts"
          type="symbol"
          filter={['>', ['get', 'n'], 1]}
          layout={COUNT_LAYOUT}
          paint={{ 'text-color': content, 'text-halo-color': page, 'text-halo-width': 1.5 }}
        />
      </GeoJSONSource>
    </>
  );
}
