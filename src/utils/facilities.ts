/** Geo Fencing's facilities: reading the server's records, and what the map and its search need from them. */
import { FACILITY_TYPE_NAMES, FACILITY_TYPES, type FacilityType } from '@/constants/facilities';

export type Facility = {
  name: string;
  type: FacilityType;
  lat: number;
  lon: number;
  /** What the record itself calls it, when that says more than the type: "bunker", "aerodrome". */
  kind?: string;
  capacityMw?: number;
  country?: string;
};

type Raw = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

const TYPE_BY_NAME = new Map<string, FacilityType>(
  FACILITY_TYPES.flatMap(({ key }) => [key, ...FACILITY_TYPE_NAMES[key]].map((name) => [name, key] as const)),
);
const LABELS = new Map(FACILITY_TYPES.map(({ key, label }) => [key, label]));

export const facilityLabel = (type: FacilityType): string => LABELS.get(type) ?? type;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
/** A tag's value as the rules below spell it: "Military Base" is "military_base". */
const tag = (raw: Raw, key: string): string => text(raw[key]).toLowerCase().replace(/[\s-]+/g, '_');

const set = (...values: string[]): ReadonlySet<string> => new Set(values);
const AIRPORT = set('aerodrome', 'airfield', 'airstrip', 'hangar', 'helipad', 'heliport', 'terminal');
const PORT_LAND = set('port', 'harbour', 'harbor', 'dock', 'marina', 'shipyard');
const PORT_BUILDING = set('port', 'harbour', 'harbor', 'dock', 'pier', 'quay', 'jetty', 'wharf', 'shipyard');
const PORT_STRUCTURE = set('pier', 'quay', 'wharf', 'jetty', 'breakwater', 'dock', 'dolphin', 'mooring', 'crane');
const PORT_AMENITY = set('ferry_terminal', 'boat_rental', 'boat_storage');
const PORT_WATER = set('dock', 'boatyard', 'fuel');
const PORT_SEAMARK = set('harbour', 'harbor', 'pier', 'bridge', 'berth', 'mooring', 'anchorage', 'ferry_terminal');
const INDUSTRIAL_LAND = set('industrial', 'power', 'brownfield', 'quarry');
const WAREHOUSE_LAND = set('warehouse', 'logistics', 'depot');
const WAREHOUSE_BUILDING = set('warehouse', 'storage', 'depot');
const INDUSTRIAL_BUILDING = set('industrial', 'factory', 'power_plant', 'power_station', 'electricity');
const AIRPORT_BUILDING = set('airport_terminal', 'terminal', 'hangar');
const MILITARY_BUILDING = set('military_base', 'barrack', 'barracks', 'bunker');
const INDUSTRIAL_STRUCTURE = set('wind_farm', 'power_station', 'biogas_plant', 'heat_plant', 'solar_panels');
const MILITARY_STRUCTURE = set('radar', 'military');

/** A record's type: its own when it has one, else read from its OpenStreetMap tags, in the web's order. */
export function facilityType(raw: Raw): FacilityType {
  const named = TYPE_BY_NAME.get(tag(raw, 'type') || tag(raw, 'primary_fuel'));
  if (named && named !== 'other') return named;

  if (AIRPORT.has(tag(raw, 'aeroway'))) return 'airport';

  const landuse = tag(raw, 'landuse');
  const building = tag(raw, 'building');
  const structure = tag(raw, 'man_made');
  if (
    raw.port ||
    raw.harbour ||
    raw.harbor ||
    PORT_LAND.has(landuse) ||
    PORT_BUILDING.has(building) ||
    PORT_STRUCTURE.has(structure) ||
    PORT_AMENITY.has(tag(raw, 'amenity')) ||
    PORT_WATER.has(tag(raw, 'waterway')) ||
    PORT_SEAMARK.has(tag(raw, 'seamark:type') || tag(raw, 'seamark_type'))
  ) {
    return 'port';
  }

  const military = tag(raw, 'military');
  if (military && military !== 'no') return 'military';

  if (INDUSTRIAL_LAND.has(landuse)) return 'industrial';
  if (WAREHOUSE_LAND.has(landuse)) return 'warehouse';
  if (landuse === 'windfarm') return 'wind';
  if (landuse === 'aeroway' || landuse === 'airport') return 'airport';

  if (WAREHOUSE_BUILDING.has(building)) return 'warehouse';
  if (INDUSTRIAL_BUILDING.has(building)) return 'industrial';
  if (AIRPORT_BUILDING.has(building)) return 'airport';
  if (MILITARY_BUILDING.has(building)) return 'military';

  if (INDUSTRIAL_STRUCTURE.has(structure)) return 'industrial';
  if (MILITARY_STRUCTURE.has(structure)) return 'military';
  return tag(raw, 'power') === 'plant' ? 'industrial' : 'other';
}

/** The tags that say what a place is, most telling first. */
const KIND_TAGS = [
  'military', 'aeroway', 'harbour', 'harbor', 'port', 'man_made', 'seamark:type', 'seamark_type', 'amenity',
  'waterway', 'building', 'landuse',
];

function kindOf(raw: Raw, type: FacilityType): string | undefined {
  for (const key of KIND_TAGS) {
    const value = tag(raw, key);
    if (value && value !== 'yes' && value !== 'no') return value === type ? undefined : value.replace(/_/g, ' ');
  }
  return undefined;
}

type Place = { lat: number; lon: number };

function toPlace(lat: unknown, lon: unknown): Place | undefined {
  if (typeof lat !== 'number' && typeof lat !== 'string') return undefined;
  if (typeof lon !== 'number' && typeof lon !== 'string') return undefined;
  if (lat === '' || lon === '') return undefined;
  const place = { lat: Number(lat), lon: Number(lon) };
  return Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180 ? place : undefined;
}

/** The points in a value that should have been one number: `[lon, lat]`, or lists of those. */
function pointsIn(value: unknown): Place[] {
  if (!Array.isArray(value)) return [];
  const point = toPlace(value[1], value[0]);
  return point ? [point] : value.flatMap(pointsIn);
}

/**
 * Where a record is. A site with an outline has points of it in both `lat` and `lon`, each as
 * `[lon, lat]`: their middle is used, as on the web. About a third of the records have no position.
 */
function position(raw: Raw): Place | undefined {
  for (const from of [raw, raw.location, raw.location_point]) {
    if (!isRecord(from)) continue;
    const place = toPlace(from.lat, from.lon);
    if (place) return place;
    const points = [...pointsIn(from.lat), ...pointsIn(from.lon)];
    if (points.length) {
      return {
        lat: points.reduce((sum, point) => sum + point.lat, 0) / points.length,
        lon: points.reduce((sum, point) => sum + point.lon, 0) / points.length,
      };
    }
  }
  return undefined;
}

/** One of the server's records, or nothing when it has no place on a map. */
export function toFacility(raw: unknown): Facility | undefined {
  if (!isRecord(raw)) return undefined;
  const place = position(raw);
  if (!place) return undefined;
  const type = facilityType(raw);
  return {
    ...place,
    type,
    name: text(raw.name) || `Unnamed (${facilityLabel(type)})`,
    kind: kindOf(raw, type),
    capacityMw: typeof raw.capacity_mw === 'number' ? raw.capacity_mw : undefined,
    country: text(raw.country) || undefined,
  };
}

/**
 * The facilities of some types as GeoJSON for the map: `i` is the facility's index in the list, `t` its
 * type. Written by hand: there can be hundreds of thousands, and nothing in it needs escaping.
 */
export function toGeoJson(facilities: readonly Facility[], types: ReadonlySet<FacilityType>): string {
  const features: string[] = [];
  if (types.size) {
    for (let i = 0; i < facilities.length; i++) {
      const { type, lat, lon } = facilities[i];
      if (!types.has(type)) continue;
      features.push(
        `{"type":"Feature","geometry":{"type":"Point","coordinates":[${lon},${lat}]},"properties":{"i":${i},"t":"${type}"}}`,
      );
    }
  }
  return `{"type":"FeatureCollection","features":[${features.join(',')}]}`;
}

/** The first `limit` facilities with the text in their name, those starting with it first, as indexes in the list. */
export function searchFacilities(facilities: readonly Facility[], query: string, limit: number): number[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [];
  const starting: number[] = [];
  const containing: number[] = [];
  for (let i = 0; i < facilities.length && starting.length < limit; i++) {
    const at = facilities[i].name.toLowerCase().indexOf(wanted);
    if (at === 0) starting.push(i);
    else if (at > 0 && containing.length < limit) containing.push(i);
  }
  return [...starting, ...containing].slice(0, limit);
}
