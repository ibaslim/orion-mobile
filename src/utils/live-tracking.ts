/** Geo Fencing's planes and ships: reading the server's answers, where each one is by now, and its details. */
import {
  ALTITUDE_COLORS,
  GROUND_COLOR,
  NAV_STATUS,
  SHIP_COLOR,
  shipType,
} from '@/constants/live-tracking';

export type LiveKind = 'planes' | 'ships';

type Raw = Readonly<Record<string, unknown>>;

export type LiveItem = {
  /** The plane's ICAO24 or the ship's MMSI. */
  id: string;
  lat: number;
  lon: number;
  /** Where it is heading, in degrees from north. */
  course?: number;
  /** Metres a second; nothing when it stands still. */
  speed?: number;
  /** When this position was first received, for working out where it is by now. */
  at: number;
  raw: Raw;
};

/** A part of the world, as the server asks for it. */
export type Area = { lat_min: number; lat_max: number; lon_min: number; lon_max: number };

export type Fact = { label: string; value: string };

const KNOT = 0.514444;
const FEET = 3.28084;
/** A position is moved on for this long at most: after that where it is now is a guess. */
const MAX_AHEAD_S = 30;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const asRecord = (value: unknown): Raw => (isRecord(value) ? value : {});

function numberOf(raw: Raw, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    if (value === '' || !Number.isFinite(Number(value))) continue;
    return Number(value);
  }
  return undefined;
}

function textOf(raw: Raw, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = raw[key];
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return undefined;
}

/** A direction, or nothing: AIS sends 360 for an unknown course and 511 for an unknown heading. */
const direction = (value: number | undefined) =>
  value !== undefined && value >= 0 && value < 360 ? value : undefined;
/** AIS sends 102.3 knots for an unknown speed. */
const shipKnots = (raw: Raw) => {
  const knots = numberOf(raw, 'speed', 'sog', 'SOG', 'Speed');
  return knots !== undefined && knots >= 0 && knots < 102 ? knots : undefined;
};
/** The course is the way it moves, the heading the way it points: the web prefers the first. */
const shipCourse = (raw: Raw) =>
  direction(numberOf(raw, 'course', 'cog', 'COG', 'Course')) ??
  direction(numberOf(raw, 'true_heading', 'heading', 'HDG', 'Heading'));

function toItem(kind: LiveKind, value: unknown, at: number): LiveItem | undefined {
  if (!isRecord(value)) return undefined;
  const place = isRecord(value.position) ? value.position : isRecord(value.location) ? value.location : value;
  const lat = numberOf(value, 'latitude', 'lat', 'LAT', 'Latitude') ?? numberOf(place, 'latitude', 'lat');
  const lon = numberOf(value, 'longitude', 'lon', 'lng', 'LON', 'Longitude') ?? numberOf(place, 'longitude', 'lon', 'lng');
  const id = kind === 'planes' ? textOf(value, 'icao24') : textOf(value, 'mmsi', 'MMSI', 'Mmsi');
  if (!id || lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined;

  if (kind === 'planes') {
    const speed = value.on_ground ? undefined : numberOf(value, 'velocity');
    return { id, lat, lon, at, raw: value, course: direction(numberOf(value, 'true_track')), speed };
  }
  const knots = shipKnots(value);
  return { id, lat, lon, at, raw: value, course: shipCourse(value), speed: knots === undefined ? undefined : knots * KNOT };
}

const statusOf = (response: Raw) => String(asRecord(response.result).status ?? response.status ?? '').toLowerCase();

export type LiveAnswer = {
  /** `null` when the server is still working on it, or sent no list. */
  items: LiveItem[] | null;
  /** The feed behind the server has a problem, so what it sent may be old or missing. */
  feedDown: boolean;
  /** Seconds the server asks to wait. */
  retryAfter?: number;
};

export function readLiveAnswer(kind: LiveKind, response: unknown, at: number): LiveAnswer {
  const outer = asRecord(response);
  const payload = isRecord(outer.result) ? outer.result : outer;
  const list = kind === 'planes' ? payload.aircraft : (payload.ships ?? payload.vessels ?? payload.items);
  const feedDown = Boolean(payload.error ?? payload.error_message ?? payload.last_error) || payload.connected === false;
  const retryAfter = numberOf(payload, 'retry_after');
  if (!Array.isArray(list)) return { items: numberOf(payload, 'count') === 0 ? [] : null, feedDown, retryAfter };
  return { items: list.flatMap((value) => toItem(kind, value, at) ?? []), feedDown, retryAfter };
}

/** The same position sent again keeps its first time, or the marker would jump back to where it was. */
export function keepTimes(last: readonly LiveItem[], next: readonly LiveItem[]): LiveItem[] {
  const known = new Map(last.map((item) => [item.id, item]));
  return next.map((item) => {
    const old = known.get(item.id);
    return old && old.lat === item.lat && old.lon === item.lon ? { ...item, at: old.at } : item;
  });
}

export const isPending = (response: unknown) => ['pending', 'busy', 'processing', 'running', 'queued'].includes(statusOf(asRecord(response)));

/** One plane or ship from its own answer, which comes in several shapes. */
export function readLiveDetails(kind: LiveKind, response: unknown): Raw | null {
  const outer = asRecord(response);
  const payload = isRecord(outer.result) ? outer.result : outer;
  const found =
    kind === 'planes' ? (payload.aircraft ?? payload.aircrafts) : (payload.ship ?? payload.ships ?? payload.vessels);
  const one = Array.isArray(found) ? found[0] : found;
  if (isRecord(one)) {
    // The path can be beside the plane rather than in it.
    const { track, path } = payload;
    return { ...one, ...(track ? { track } : {}), ...(path ? { path } : {}) };
  }
  return payload.icao24 !== undefined || payload.mmsi !== undefined ? payload : null;
}

/** Where a plane or ship is by `now`, going on at its last speed and direction. */
export function positionAt({ lat, lon, course, speed, at }: LiveItem, now: number): { lat: number; lon: number } {
  const seconds = Math.min((now - at) / 1000, MAX_AHEAD_S);
  if (!speed || course === undefined || seconds <= 0) return { lat, lon };
  const angle = (course * Math.PI) / 180;
  const metres = speed * seconds;
  const perDegree = 111320;
  return {
    lat: lat + (Math.cos(angle) * metres) / perDegree,
    lon: lon + (Math.sin(angle) * metres) / Math.max(1, perDegree * Math.cos((lat * Math.PI) / 180)),
  };
}

const feetOf = (raw: Raw) => {
  const metres = numberOf(raw, 'baro_altitude', 'geo_altitude');
  return metres === undefined ? undefined : metres * FEET;
};

export function liveColor(kind: LiveKind, raw: Raw): string {
  if (kind === 'ships') return SHIP_COLOR;
  if (raw.on_ground) return GROUND_COLOR;
  const feet = feetOf(raw) ?? 0;
  return ALTITUDE_COLORS.find(({ below }) => feet < below)?.color ?? GROUND_COLOR;
}

/** For the map: `i` the id, `r` the turn, `c` the colour, `s` 1 for the selected one. */
export function liveGeoJson(kind: LiveKind, items: readonly LiveItem[], now: number, selectedId?: string): string {
  const features = items.map((item) => {
    const { lat, lon } = positionAt(item, now);
    return `{"type":"Feature","geometry":{"type":"Point","coordinates":[${lon},${lat}]},"properties":{"i":${JSON.stringify(item.id)},"r":${item.course ?? 0},"c":"${liveColor(kind, item.raw)}","s":${item.id === selectedId ? 1 : 0}}}`;
  });
  return `{"type":"FeatureCollection","features":[${features.join(',')}]}`;
}

/** The path a plane flew, ending at the plane, as `[lon, lat]`. Nothing when the server has none. */
export function flightPath(raw: Raw, end: { lat: number; lon: number }): [number, number][] | null {
  const path = asRecord(raw.track).path ?? raw.path;
  if (!Array.isArray(path)) return null;
  // Each point is [time, latitude, longitude, ...].
  const points = path.flatMap((point): [number, number][] =>
    Array.isArray(point) && Number.isFinite(point[1]) && Number.isFinite(point[2]) ? [[point[2], point[1]]] : [],
  );
  if (points.length < 2) return null;
  points.push([end.lon, end.lat]);
  // Over the date line it goes on past 180, or it would be drawn back across the whole map.
  for (let i = points.length - 2; i >= 0; i--) {
    const next = points[i + 1][0];
    points[i][0] += Math.round((next - points[i][0]) / 360) * 360;
  }
  return points;
}

export const WORLD: Area = { lat_min: -90, lat_max: 90, lon_min: -180, lon_max: 180 };

/**
 * The area to ask for: what the map shows and a part of that around it, so a small move needs nothing new.
 * `bounds` is `[west, south, east, north]`, which can go past 180: then all the way round is asked.
 */
export function areaAround([west, south, east, north]: readonly [number, number, number, number], margin = 0.25): Area {
  const across = (east - west) * margin;
  const up = (north - south) * margin;
  const round = east <= west || west - across < -180 || east + across > 180;
  return {
    lat_min: Math.max(-90, south - up),
    lat_max: Math.min(90, north + up),
    lon_min: round ? -180 : west - across,
    lon_max: round ? 180 : east + across,
  };
}

export const itemsIn = (items: readonly LiveItem[], area: Area): readonly LiveItem[] =>
  items.filter(
    ({ lat, lon }) => lat >= area.lat_min && lat <= area.lat_max && lon >= area.lon_min && lon <= area.lon_max,
  );

/** Whether what was asked for still suits the map: it covers it, and isn't far more than it shows. */
export function stillCovers(area: Area, [west, south, east, north]: readonly [number, number, number, number]): boolean {
  if (south < area.lat_min || north > area.lat_max) return false;
  const all = area.lon_max - area.lon_min >= 360;
  if (!all && (east <= west || west < area.lon_min || east > area.lon_max)) return false;
  return area.lat_max - area.lat_min <= 4 * (north - south);
}

const whole = (value: number) => Math.round(value).toLocaleString('en-US');
const clock = (seconds: number | undefined) =>
  seconds === undefined ? undefined : new Date(seconds * 1000).toLocaleTimeString('en-GB');
const degrees = (value: number | undefined) => (value === undefined ? undefined : `${Math.round(value)}°`);
const pace = (metres: number) => `${whole(metres * 3.6)} km/h (${whole(metres / KNOT)} kn)`;

function climb(metres: number | undefined): string | undefined {
  if (metres === undefined) return undefined;
  if (Math.abs(metres) < 0.5) return 'Level';
  return `${metres > 0 ? 'Climbing' : 'Descending'} ${Math.abs(metres).toFixed(1)} m/s`;
}

const facts = (rows: readonly (readonly [string, string | undefined])[]): Fact[] =>
  rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));

function planeFacts(raw: Raw, place: string): Fact[] {
  const metres = numberOf(raw, 'baro_altitude', 'geo_altitude');
  const speed = numberOf(raw, 'velocity');
  return facts([
    ['Altitude', metres === undefined ? undefined : `${whole(metres)} m (${whole(metres * FEET)} ft)`],
    ['Speed', speed === undefined ? undefined : pace(speed)],
    ['Heading', degrees(direction(numberOf(raw, 'true_track')))],
    ['Vertical rate', raw.on_ground ? undefined : climb(numberOf(raw, 'vertical_rate'))],
    ['Coordinates', place],
    ['Country', textOf(raw, 'origin_country')],
    ['Operator', textOf(raw, 'operator')],
    ['Aircraft type', textOf(raw, 'aircraft_type', 't')],
    ['Registration', textOf(raw, 'registration', 'r')],
    ['Callsign', textOf(raw, 'callsign')],
    ['ICAO24', textOf(raw, 'icao24')],
    ['Category', textOf(raw, 'category_label')],
    ['Squawk', textOf(raw, 'squawk')],
    ['Last position', clock(numberOf(raw, 'time_position'))],
    ['Last contact', clock(numberOf(raw, 'last_contact'))],
    ['Position source', textOf(raw, 'position_source_label')],
    ['Source', textOf(raw, 'source')],
    ['Description', textOf(raw, 'description', 'desc')],
  ]);
}

const SHIP_KNOWN = new Set(
  (
    'mmsi MMSI Mmsi name ship_name vessel_name VesselName call_sign callsign CallSign destination Destination speed sog SOG Speed ' +
    'course cog COG Course true_heading heading HDG Heading nav_status navigational_status status_code ship_type ShipType type ' +
    'latitude lat LAT Latitude longitude lon lng LON Longitude imo dim_bow dim_stern dim_port dim_starboard ' +
    'position_received_at seen_at timestamp msg_type'
  ).split(' '),
);
const labelOf = (key: string) => {
  const words = key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Length and width in metres, from how far the ship reaches each way from its antenna. */
function shipSize(raw: Raw): string | undefined {
  const length = (numberOf(raw, 'dim_bow') ?? 0) + (numberOf(raw, 'dim_stern') ?? 0);
  const width = (numberOf(raw, 'dim_port') ?? 0) + (numberOf(raw, 'dim_starboard') ?? 0);
  return length && width ? `${length} × ${width} m` : undefined;
}

function shipFacts(raw: Raw, place: string): Fact[] {
  const knots = shipKnots(raw);
  const status = numberOf(raw, 'nav_status', 'navigational_status', 'status_code');
  return [
    ...facts([
      ['Status', status === undefined ? undefined : NAV_STATUS[status]],
      ['Destination', textOf(raw, 'destination', 'Destination')],
      ['Speed', knots === undefined ? undefined : `${knots.toFixed(1)} kn (${whole(knots * KNOT * 3.6)} km/h)`],
      ['Course', degrees(direction(numberOf(raw, 'course', 'cog', 'COG', 'Course')))],
      ['Heading', degrees(direction(numberOf(raw, 'true_heading', 'heading', 'HDG', 'Heading')))],
      ['Coordinates', place],
      ['Callsign', textOf(raw, 'call_sign', 'callsign', 'CallSign')],
      ['MMSI', textOf(raw, 'mmsi', 'MMSI', 'Mmsi')],
      // 0 when the ship hasn't got one.
      ['IMO', numberOf(raw, 'imo') ? textOf(raw, 'imo') : undefined],
      ['Size', shipSize(raw)],
      ['Last position', clock(numberOf(raw, 'position_received_at', 'seen_at'))],
    ]),
    // Whatever else the feed sends, under its own name, as the web's "Additional Data".
    ...facts(Object.keys(raw).flatMap((key) => (SHIP_KNOWN.has(key) ? [] : [[labelOf(key), textOf(raw, key)] as const]))),
  ];
}

export function describeLive(kind: LiveKind, raw: Raw, { lat, lon }: { lat: number; lon: number }) {
  const place = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  if (kind === 'planes') {
    return {
      title: textOf(raw, 'callsign', 'registration', 'icao24') ?? 'Plane',
      subtitle: raw.on_ground ? 'Plane, on the ground' : 'Plane, in flight',
      facts: planeFacts(raw, place),
    };
  }
  const type = shipType(numberOf(raw, 'ship_type', 'ShipType', 'type') ?? -1);
  return {
    title: textOf(raw, 'name', 'ship_name', 'vessel_name', 'VesselName', 'mmsi', 'MMSI', 'Mmsi') ?? 'Ship',
    subtitle: type ? `Ship, ${type.toLowerCase()}` : 'Ship',
    facts: shipFacts(raw, place),
  };
}
