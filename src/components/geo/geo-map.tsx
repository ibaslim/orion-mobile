import type { CameraRef, LngLatBounds } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { FacilityCard } from '@/components/geo/facility-card';
import { FacilityDot } from '@/components/geo/facility-dot';
import { FacilityLayer } from '@/components/geo/facility-layer';
import { FacilityTypesSheet } from '@/components/geo/facility-types-sheet';
import { LiveCard } from '@/components/geo/live-card';
import { LiveButtons, LiveStatus, type LiveShown } from '@/components/geo/live-controls';
import { LiveImages, LiveLayer } from '@/components/geo/live-layer';
import { WorldMap } from '@/components/geo/world-map';
import { ZoomButtons } from '@/components/geo/zoom-buttons';
import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { FACILITY_ZOOM, furthestZoom, MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_START, MOVING_ZOOM } from '@/constants/map';
import { useFacilities, useFacilitySearch } from '@/hooks/use-facilities';
import { useLiveDetails, useLiveTracking } from '@/hooks/use-live-tracking';
import { useMapOffline } from '@/hooks/use-map-offline';
import { getErrorMessage, isApiError } from '@/services/api';
import {
  countShown,
  facilityAt,
  loadFacilities,
  showFacilityTypes,
  type FacilitiesState,
} from '@/services/facilities';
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

const MOVE_MS = 600;
const ZOOM_MS = 300;
/** The map must rest this long before a new area is asked for. */
const REST_MS = 500;
const count = (value: number) => value.toLocaleString('en-US');

/** Why parts of the map are blank, over the map. */
function OfflineLabel() {
  return (
    <Appear
      from={-4}
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-3.5 py-2">
      <Icon icon={ICONS.offline} size={16} tone="danger" />
      <Text className="text-sm text-content">No connection</Text>
    </Appear>
  );
}

/** How far the download is, over the map. Nothing once it is done. */
function LoadStatus({ state: { status, total, error } }: { state: FacilitiesState }) {
  const spinner = useCSSVariable('--color-content-muted');
  if (status === 'done' || status === 'idle') return null;
  const stopped = total ? `Stopped at ${count(total)} facilities.` : '';
  // The label above says when there is no connection, and this stays after it is back.
  const problem = isApiError(error) && error.kind === 'network' ? stopped || 'Facilities didn’t load.' : `${stopped} ${getErrorMessage(error)}`.trim();
  return (
    <View
      accessibilityLiveRegion={status === 'error' ? 'polite' : 'none'}
      className="max-w-72 flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-3.5 py-2">
      {status === 'loading' ? (
        <>
          <ActivityIndicator size="small" color={typeof spinner === 'string' ? spinner : undefined} />
          <Text className="text-sm text-content">
            {total ? `Loading facilities: ${count(total)}` : 'Loading facilities'}
          </Text>
        </>
      ) : (
        <>
          <Text className="shrink text-sm text-content">{problem}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => void loadFacilities()}
            className="active:opacity-60">
            <Text className="text-sm font-bold text-primary">Try again</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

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

/** What the open card is about. */
type Selected = { facility: Facility } | { kind: LiveKind; item: LiveItem };

type GeoMapProps = {
  /** The text in the header's search field. */
  query: string;
  /** A facility was picked from the results, so the search is over. */
  onSearchDone: () => void;
};

/** Geo Fencing's map: every facility in the world with a search by name, live planes and ships, and details. */
export function GeoMap({ query, onSearchDone }: GeoMapProps) {
  const camera = useRef<CameraRef>(null);
  const state = useFacilities();
  const mapOffline = useMapOffline();
  const found = useFacilitySearch(query);
  const [selected, setSelected] = useState<Selected>();
  const [choosing, setChoosing] = useState(false);
  const { types, status } = state;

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
          data={state.mapData}
          selected={facility}
          onSelect={(index, y) => {
            const tapped = facilityAt(index);
            if (tapped) select({ facility: tapped }, tapped, y);
          }}
          onCluster={(center, zoom) =>
            camera.current?.easeTo({ center, zoom: Math.min(zoom + 0.5, MAP_MAX_ZOOM), duration: MOVE_MS })
          }
        />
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
        <LiveButtons shown={shown} onToggle={toggleLive} />
        <ZoomButtons zoom={zoom} furthest={furthest} onZoom={zoomBy} />
      </View>

      <View pointerEvents="box-none" className="absolute inset-x-3 top-3">
        {found ? (
          <SearchResults indexes={found} loading={status === 'loading'} onPick={pick} />
        ) : (
          <View pointerEvents="box-none" className="items-start gap-2">
            {offline ? <OfflineLabel /> : null}
            <LoadStatus state={state} />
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
              {types.size ? `${count(countShown(state))} shown` : 'Choose facilities to show'}
            </Text>
          </Pressable>
        )}
      </View>

      <FacilityTypesSheet visible={choosing} onClose={() => setChoosing(false)} state={state} />
    </View>
  );
}
