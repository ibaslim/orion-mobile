/**
 * The Geo Fencing map's street styles, from OpenFreeMap (openfreemap.org): free, no key, but its credit
 * must stay on the map, which the attribution button shows. Light is the web app's own style.
 */
export const STREET_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/fiord',
} as const;

/** Where the web's map starts, as [longitude, latitude]. Its zoom of 2.5 is 1.5 here: MapLibre's tiles are twice as wide. */
export const MAP_START = { center: [67.35, 24.78] as [number, number], zoom: 1.5 };

export const MAP_MIN_ZOOM = 0.5;
export const MAP_MAX_ZOOM = 18;
/** The furthest a map this high really goes: the world, 512 wide and high at zoom 0, has to fill it. */
export const furthestZoom = (height: number) => Math.max(MAP_MIN_ZOOM, Math.log2(height / 512));

/** The latitude to centre the map on so that this one is `up` dp above the middle. */
export function latitudeBelow(lat: number, up: number, zoom: number): number {
  const mercator = Math.asinh(Math.tan((lat * Math.PI) / 180)) - (up / (512 * 2 ** zoom)) * 2 * Math.PI;
  return (Math.atan(Math.sinh(mercator)) * 180) / Math.PI;
}

/** How close the map goes to a facility picked from the search. */
export const FACILITY_ZOOM = 12;
/** From this zoom planes and ships are seen to move from one second to the next. */
export const MOVING_ZOOM = 7;
/** Past this zoom every facility is drawn on its own rather than in a cluster. */
export const CLUSTER_MAX_ZOOM = 11;
/** The one font both street styles come with, so the numbers on clusters must use it. */
export const MAP_FONT = ['Noto Sans Regular'];
