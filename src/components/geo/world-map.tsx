import { Camera, LogManager, Map, type CameraRef, type LngLatBounds, type MapRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useCSSVariable, useUniwind } from 'uniwind';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ICONS } from '@/constants/icons';
import { MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_START, STREET_STYLES } from '@/constants/map';
import { onMapReachable, reportMapOffline } from '@/hooks/use-map-offline';

/** How Android and iOS word a request that failed because the phone is offline or its connection dropped. */
const NO_CONNECTION =
  /unable to resolve host|failed to connect|software caused connection abort|connection reset|timed? ?out|appears to be offline|hostname could not be found|connection was lost|could not connect to the server/i;

// The development build covers the screen with every warning and error the map reports, so the harmless
// ones are kept out of that. Return true for a message that has been dealt with.
LogManager.onLog(({ level, tag, message }) => {
  // Moving the map drops the pictures it no longer needs, which the library reports as failed requests.
  if (level === 'warn' && tag === 'Mbgl-HttpRequest' && /cancel/i.test(message)) return true;
  // Without a connection each missing tile is an error of its own.
  if (level === 'error' && NO_CONNECTION.test(message)) {
    if (__DEV__) console.info(`Map offline: ${message}`);
    reportMapOffline();
    return true;
  }
  return false;
});

type LoadState = 'loading' | 'ready' | 'failed';

type WorldMapProps = {
  cameraRef?: Ref<CameraRef>;
  /** A tap on the map itself, not on something drawn on it. */
  onPress?: () => void;
  /** What the map shows, as `[west, south, east, north]`: once it has loaded and after each move. */
  onView?: (bounds: LngLatBounds, zoom: number) => void;
  /** Sources and layers. */
  children?: ReactNode;
};

/** The world street map, in the app's theme. It always faces north and stays flat, as on the web. */
export function WorldMap({ cameraRef, onPress, onView, children }: WorldMapProps) {
  const map = useRef<MapRef>(null);
  const { theme } = useUniwind();
  const spinner = useCSSVariable('--color-content-muted');
  const [state, setState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  /** Where the map opens, and where it is now. */
  const [start, setStart] = useState(MAP_START);
  const place = useRef(MAP_START);

  // The map never asks again for a tile that failed, so once it can it is built anew where it was.
  useEffect(
    () =>
      onMapReachable(() => {
        setStart(place.current);
        setState((last) => (last === 'ready' ? last : 'loading'));
        setAttempt((count) => count + 1);
      }),
    [],
  );

  const loaded = () => {
    setState('ready');
    map.current
      ?.getViewState()
      .then(({ bounds, zoom }) => onView?.(bounds, zoom))
      // The screen was left meanwhile.
      .catch(() => undefined);
  };

  const retry = () => {
    setState('loading');
    setAttempt((count) => count + 1);
  };

  return (
    <View className="flex-1">
      <Map
        key={attempt}
        ref={map}
        accessibilityLabel="World map"
        mapStyle={theme === 'dark' ? STREET_STYLES.dark : STREET_STYLES.light}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attribution
        // Clear of the controls at the bottom.
        attributionPosition={{ top: 8, right: 8 }}
        onPress={onPress}
        onRegionDidChange={({ nativeEvent: { bounds, center, zoom } }) => {
          place.current = { center, zoom };
          onView?.(bounds, zoom);
        }}
        onDidFinishLoadingMap={loaded}
        onDidFailLoadingMap={() => setState('failed')}>
        <Camera ref={cameraRef} initialViewState={start} minZoom={MAP_MIN_ZOOM} maxZoom={MAP_MAX_ZOOM} />
        {children}
      </Map>
      {state === 'ready' ? null : (
        // Over the map, which is blank until its style has arrived.
        <View style={StyleSheet.absoluteFill} className="items-center justify-center bg-page">
          {state === 'loading' ? (
            <ActivityIndicator
              accessibilityLabel="Loading the map"
              color={typeof spinner === 'string' ? spinner : undefined}
            />
          ) : (
            <EmptyState
              icon={ICONS.error}
              title="The map didn’t load"
              description="Check your connection and try again.">
              <Button label="Try again" variant="secondary" onPress={retry} />
            </EmptyState>
          )}
        </View>
      )}
    </View>
  );
}
