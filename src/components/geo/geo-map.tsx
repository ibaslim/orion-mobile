import type { CameraRef, LngLatBounds } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { FacilityCard } from '@/components/geo/facility-card';
import { FacilityDot } from '@/components/geo/facility-dot';
import { FacilityLayer } from '@/components/geo/facility-layer';
import { FacilityTypesSheet } from '@/components/geo/facility-types-sheet';
import { LiveCard } from '@/components/geo/live-card';
import { LiveButtons, LiveStatus, type LiveShown } from '@/components/geo/live-controls';
import { LiveImages, LiveLayer } from '@/components/geo/live-layer';
import { MapButton } from '@/components/geo/map-button';
import { FacilitiesStatus, OfflineLabel, ThreatStatus } from '@/components/geo/map-status';
import { ThreatCard, ThreatLinkCard } from '@/components/geo/threat-card';
import { ThreatIntelSheet } from '@/components/geo/threat-intel-sheet';
import { ThreatImages, ThreatLayer } from '@/components/geo/threat-layer';
import { WorldMap } from '@/components/geo/world-map';
import { ZoomButtons } from '@/components/geo/zoom-buttons';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { FACILITY_ZOOM, furthestZoom, latitudeBelow, MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_START, MOVING_ZOOM } from '@/constants/map';
import { useFacilities, useFacilitySearch, useShownCount } from '@/hooks/use-facilities';
import { useLiveDetails, useLiveTracking } from '@/hooks/use-live-tracking';
import { useMapOffline } from '@/hooks/use-map-offline';
import { useThreatIntel } from '@/hooks/use-threat-intel';
import { facilityAt, showFacilityTypes } from '@/services/facilities';
import { facilityLabel, type Facility } from '@/utils/facilities';
import {
  areaAround,
  itemsIn,
  stillCovers,
  WORLD,
  type Area,
  type LiveItem,
  type LiveKind,
} from '@/utils/live-tracking';
import { formatCount } from '@/utils/numbers';
import type { ThreatLink, ThreatPlace } from '@/utils/threat-intel';

const MOVE_MS = 600;
const ZOOM_MS = 300;
/** The map must rest this long before a new area is asked for. */
const REST_MS = 500;

function SearchResults({
  indexes,
  loading,
  onPick,
}: {
  indexes: readonly number[];
  loading: boolean;
  onPick: (index: number) => void;
}) {
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-surface">
      {indexes.map((index) => {
        const facility = facilityAt(index);
        if (!facility) return null;
        return (
          <Pressable
            key={index}
            accessibilityRole="button"
            onPress={() => onPick(index)}
            className="min-h-12 flex-row items-center gap-3 px-4 py-2 active:bg-surface-muted">
            <FacilityDot type={facility.type} />
            <Text numberOfLines={1} className="flex-1 text-[15px] text-content">
              {facility.name}
            </Text>
            <Text className="text-sm text-content-muted">{facilityLabel(facility.type)}</Text>
          </Pressable>
        );
      })}
      {indexes.length === 0 || loading ? (
        <Text className="px-4 py-3 text-sm text-content-muted">
          {loading
            ? indexes.length
              ? 'Still loading, more may appear.'
              : 'None found yet, still loading.'
            : 'No facility has that name.'}
        </Text>
      ) : null}
    </View>
  );
}

/** On its own, so that only this is drawn again as facilities load. */
function ShownCount() {
  return `${formatCount(useShownCount())} shown`;
}

/** What the open card is about. */
type Selected =
  | { facility: Facility }
  | { kind: LiveKind; item: LiveItem }
  | { threat: ThreatPlace }
  | { link: ThreatLink };

type GeoMapProps = {
  /** The text in the header's search field. */
  query: string;
  /** A facility was picked from the results, so the search is over. */
  onSearchDone: () => void;
};

/** Geo Fencing's map: every facility in the world with a search by name, live planes and ships, threat intel, and details. */
export function GeoMap({ query, onSearchDone }: GeoMapProps) {
  const camera = useRef<CameraRef>(null);
  const { types, mapData, status } = useFacilities();
  const mapOffline = useMapOffline();
  const found = useFacilitySearch(query);
  const [selected, setSelected] = useState<Selected>();
  const [choosing, setChoosing] = useState(false);
  const threats = useThreatIntel();
  const [choosingThreats, setChoosingThreats] = useState(false);

  const [shown, setShown] = useState<LiveShown>({ planes: false, ships: false });
  /** What the map shows, and the larger area around it that is loaded and drawn. */
  const [view, setView] = useState<Area | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const height = useRef(0);
  const [zoom, setZoom] = useState(MAP_START.zoom);
  const [furthest, setFurthest] = useState(MAP_MIN_ZOOM);
  /** Where the zoom buttons are taking the map, and until when. */
  const zooming = useRef({ to: 0, until: 0 });
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  const live = {
    planes: useLiveTracking('planes', shown.planes, area),
    ships: useLiveTracking('ships', shown.ships, WORLD),
  };
  const near = {
    planes: area ? itemsIn(live.planes.items, area) : [],
    ships: area ? itemsIn(live.ships.items, area) : [],
  };
  const counts = {
    planes: view ? itemsIn(near.planes, view).length : 0,
    ships: view ? itemsIn(near.ships, view).length : 0,
  };
  // Until the map has opened, it says itself that it can't load.
  const offline = mapOffline && view !== null;
  const facility = selected && 'facility' in selected ? selected.facility : undefined;
  const tracked = selected && 'item' in selected ? selected : undefined;
  // As they are now: more may have loaded there since, and a kind no longer shown takes its card with it.
  const threat = selected && 'threat' in selected ? threats.places.find(({ id }) => id === selected.threat.id) : undefined;
  const link = selected && 'link' in selected ? threats.links.find(({ id }) => id === selected.link.id) : undefined;
  // Its newest position, or the last known one when it has left the list.
  const item = tracked && (live[tracked.kind].items.find(({ id }) => id === tracked.item.id) ?? tracked.item);
  const details = useLiveDetails(tracked?.kind, tracked?.item.id);

  const seeView = (bounds: LngLatBounds, now: number) => {
    setZoom(now);
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      setView(areaAround(bounds, 0));
      setArea((asked) => (asked && stillCovers(asked, bounds) ? asked : areaAround(bounds)));
    }, REST_MS);
  };

  const select = (next: Selected, place: { lat: number; lon: number }, y: number) => {
    Keyboard.dismiss();
    setSelected(next);
    // In the lower half its card would cover it.
    if (y > height.current / 2) camera.current?.easeTo({ center: [place.lon, place.lat], duration: MOVE_MS });
  };

  /** Its card can cover more than half of the map, so the place goes to the upper part. */
  const selectThreat = (tapped: ThreatPlace, y: number) => {
    Keyboard.dismiss();
    setSelected({ threat: tapped });
    if (y < height.current / 3) return;
    const lat = latitudeBelow(tapped.lat, height.current / 4, zoom);
    camera.current?.easeTo({ center: [tapped.lon, lat], duration: MOVE_MS });
  };

  const openCluster = (center: [number, number], to: number) =>
    camera.current?.easeTo({ center, zoom: Math.min(to + 0.5, MAP_MAX_ZOOM), duration: MOVE_MS });

  const zoomBy = (levels: number) => {
    // Tapped again on the way: a level more than where it is going, not than where it has got to.
    const from = Date.now() < zooming.current.until ? zooming.current.to : zoom;
    const to = Math.min(MAP_MAX_ZOOM, Math.max(furthest, from + levels));
    zooming.current = { to, until: Date.now() + ZOOM_MS * 2 };
    camera.current?.zoomTo(to, { duration: ZOOM_MS });
  };

  const toggleLive = (kind: LiveKind) => {
    Keyboard.dismiss();
    if (shown[kind] && tracked?.kind === kind) setSelected(undefined);
    setShown({ ...shown, [kind]: !shown[kind] });
  };

  const pick = (index: number) => {
    const picked = facilityAt(index);
    if (!picked) return;
    Keyboard.dismiss();
    onSearchDone();
    // It may be of a type that isn't shown, and would be missing under its ring.
    if (!types.has(picked.type)) showFacilityTypes([...types, picked.type]);
    setSelected({ facility: picked });
    camera.current?.flyTo({ center: [picked.lon, picked.lat], zoom: FACILITY_ZOOM, duration: MOVE_MS * 2 });
  };

  return (
    <View
      className="flex-1"
      onLayout={({ nativeEvent: { layout } }) => {
        height.current = layout.height;
        setFurthest(furthestZoom(layout.height));
      }}>
      <WorldMap
        cameraRef={camera}
        onView={seeView}
        onPress={() => {
          Keyboard.dismiss();
          setSelected(undefined);
        }}>
        <FacilityLayer
          data={mapData}
          selected={facility}
          onSelect={(index, y) => {
            const tapped = facilityAt(index);
            if (tapped) select({ facility: tapped }, tapped, y);
          }}
          onCluster={openCluster}
        />
        <ThreatImages />
        {threats.state.categories.size ? (
          <ThreatLayer
            places={threats.places}
            links={threats.links}
            selected={threat}
            selectedLink={link}
            onSelect={selectThreat}
            onSelectLink={(tapped) => {
              Keyboard.dismiss();
              setSelected({ link: tapped });
            }}
            onCluster={openCluster}
          />
        ) : null}
        <LiveImages />
        {(['ships', 'planes'] as const).map((kind) =>
          shown[kind] ? (
            <LiveLayer
              key={kind}
              kind={kind}
              items={near[kind]}
              selected={tracked?.kind === kind ? item : undefined}
              details={tracked?.kind === kind ? details.raw : null}
              moving={zoom >= MOVING_ZOOM}
              onSelect={(tapped, y) => select({ kind, item: tapped }, tapped, y)}
            />
          ) : null,
        )}
      </WorldMap>

      <View pointerEvents="box-none" className="absolute right-3 top-14 gap-5">
        <View className="gap-2.5">
          <LiveButtons shown={shown} onToggle={toggleLive} />
          <MapButton
            role="button"
            icon={ICONS.threats}
            label="Threat intel"
            on={threats.state.categories.size > 0}
            onPress={() => {
              Keyboard.dismiss();
              setChoosingThreats(true);
            }}
          />
        </View>
        <ZoomButtons
          atClosest={zoom >= MAP_MAX_ZOOM - 0.01}
          atFurthest={zoom <= furthest + 0.01}
          onZoom={zoomBy}
        />
      </View>

      <View pointerEvents="box-none" className="absolute inset-x-3 top-3">
        {found ? (
          <SearchResults indexes={found} loading={status === 'loading'} onPick={pick} />
        ) : (
          <View pointerEvents="box-none" className="items-start gap-2">
            {offline ? <OfflineLabel /> : null}
            <FacilitiesStatus />
            <ThreatStatus state={threats.state} />
            <LiveStatus
              shown={shown}
              status={{ planes: live.planes.status, ships: live.ships.status }}
              counts={counts}
            />
          </View>
        )}
      </View>

      <View pointerEvents="box-none" className="absolute inset-x-3 bottom-4">
        {facility ? (
          <FacilityCard
            key={`${facility.lat},${facility.lon}`}
            facility={facility}
            onClose={() => setSelected(undefined)}
          />
        ) : tracked && item ? (
          <LiveCard
            key={`${tracked.kind}:${item.id}`}
            kind={tracked.kind}
            item={item}
            details={details.raw}
            loading={details.loading}
            onClose={() => setSelected(undefined)}
          />
        ) : threat ? (
          <ThreatCard key={threat.id} place={threat} onClose={() => setSelected(undefined)} />
        ) : link ? (
          <ThreatLinkCard key={link.id} link={link} onClose={() => setSelected(undefined)} />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              Keyboard.dismiss();
              setChoosing(true);
            }}
            className="min-h-12 flex-row items-center gap-2.5 self-center rounded-full border border-border bg-surface px-5 active:bg-surface-muted">
            <Icon icon={ICONS.layers} size={18} tone="primary" />
            <Text className="text-[15px] font-semibold text-content">
              {types.size ? <ShownCount /> : 'Choose facilities to show'}
            </Text>
          </Pressable>
        )}
      </View>

      <FacilityTypesSheet visible={choosing} onClose={() => setChoosing(false)} />
      <ThreatIntelSheet visible={choosingThreats} onClose={() => setChoosingThreats(false)} state={threats.state} />
    </View>
  );
}
