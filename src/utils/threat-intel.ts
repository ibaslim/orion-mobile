/**
 * Geo Fencing's threat intel: reading the server's records and putting them on places, by the web's rules
 * (threat-lens.service.ts and satellite-intel.ts). Records name cities and countries but hold no position:
 * the server looks each pair up.
 */
import { THREAT_CATEGORIES, type ThreatCategory } from '@/constants/threat-intel';
import type { ConsolidatedSearchResponse } from '@/types/search';
import { countryName, readCountries, readCountry } from '@/utils/countries';
import { repaired } from '@/utils/search-results';

type Raw = Readonly<Record<string, unknown>>;

/** A city as the lookup is asked for it: `country` is a two-letter code in capitals. */
export type City = { city: string; country: string };
export type Position = { name: string; lat: number; lon: number };

export type ThreatRecord = {
  id: string;
  category: ThreatCategory;
  title: string;
  summary: string;
  date?: Date;
  /** Opens its report. */
  hash: string;
  /** Who is behind it, or else the source it came from, as on the web. */
  actors: readonly string[];
  /** Where it may be, the likeliest first. */
  cities: readonly City[];
};

/** A record the lookup found a place for. */
export type PlacedRecord = { record: ThreatRecord; place: Position };

/** One marker: a place with everything that is there. */
export type ThreatPlace = Position & { id: string; records: readonly ThreatRecord[] };

/** Two places the same group has leaked from. */
export type ThreatLink = { id: string; actor: string; from: ThreatPlace; to: ThreatPlace };

const COUNTRY_FIELDS = ['m_country', 'm_country_name', 'm_location', 'country', 'location'];
const TITLE_FIELDS = [
  'm_title', 'm_name', 'm_caption', 'm_media_caption', 'm_sender_name', 'm_channel_name', 'm_team', 'q', 'm_url',
];
const SUMMARY_FIELDS = ['m_important_content', 'm_summary', 'm_content', 'm_highlighted', 'm_caption', 'm_media_caption'];
const DATE_FIELDS = ['m_date', 'm_creation_date', 'm_update_date'];
/** For a record without a hash. */
const ID_FIELDS = ['doc_id', 'id', 'm_url', 'm_title', 'm_creation_date'];
/** Longer text is cut before it is cleaned: a record can hold a whole site. */
const READ_LENGTH = 2_000;
const TITLE_LENGTH = 160;
const SUMMARY_LENGTH = 220;

const LABELS = new Map<ThreatCategory, string>(THREAT_CATEGORIES.map(({ key, label }) => [key, label]));
const INDEXES = new Map<ThreatCategory, number>(THREAT_CATEGORIES.map(({ key }, index) => [key, index]));

export const threatLabel = (category: ThreatCategory): string => LABELS.get(category) ?? '';

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]);

function clean(value: unknown, length: number): string {
  const whole = Array.isArray(value) ? value.filter((part) => typeof part === 'string').join(' ') : value;
  if (typeof whole !== 'string') return '';
  const text = repaired(whole.slice(0, READ_LENGTH).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

function firstText(raw: Raw, fields: readonly string[], length: number): string {
  for (const field of fields) {
    const text = clean(raw[field], length);
    if (text) return text;
  }
  return '';
}

function dateOf(raw: Raw): Date | undefined {
  for (const field of DATE_FIELDS) {
    const value = raw[field];
    if (typeof value !== 'string' || !value.trim()) continue;
    const date = new Date(value.trim());
    if (!Number.isNaN(date.getTime())) return date;
  }
  return undefined;
}

function unique(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (!name || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Every city a record names in every country it names: which belongs where, only the lookup can tell. */
function citiesOf(raw: Raw): City[] {
  const countries = new Set(COUNTRY_FIELDS.flatMap((field) => [...readCountries(raw[field])]));
  if (!countries.size) return [];
  const names = asList(raw.m_location).flatMap((entry) =>
    // A country's own name may hold a comma ("Korea, Republic of").
    typeof entry !== 'string' || readCountry(entry) ? [] : entry.split(/[,;|]/),
  );
  return unique(names.map((name) => name.replace(/\s+/g, ' ').trim()))
    .filter((name) => !readCountry(name))
    .flatMap((city) => [...countries].map((code) => ({ city, country: code.toUpperCase() })));
}

const hashOf = (raw: Raw): string => (typeof raw.m_hash === 'string' ? raw.m_hash.trim() : '');

const idOf = (raw: Raw): string =>
  hashOf(raw) ||
  ID_FIELDS.map((field) => raw[field])
    .filter((part) => typeof part === 'string' || typeof part === 'number')
    .join('|') ||
  JSON.stringify(raw).slice(0, READ_LENGTH);

function toRecord(raw: Raw, category: ThreatCategory, id: string): ThreatRecord {
  const attackers = unique(asList(raw.m_attacker).map((name) => clean(name, TITLE_LENGTH)));
  return {
    id,
    category,
    title: firstText(raw, TITLE_FIELDS, TITLE_LENGTH) || `${threatLabel(category)} record`,
    summary: firstText(raw, SUMMARY_FIELDS, SUMMARY_LENGTH),
    date: dateOf(raw),
    hash: hashOf(raw),
    actors: attackers.length ? attackers : unique(asList(raw.m_team).map((name) => clean(name, TITLE_LENGTH))),
    cities: citiesOf(raw),
  };
}

/**
 * A page of records. Those already in `seen` are skipped, and the new ones added to it. Only records that
 * name a city are kept: the others can't be on the map, and all of them together are over 20 MB.
 */
export function readThreatPage(response: ConsolidatedSearchResponse, seen: Set<string>) {
  const records: ThreatRecord[] = [];
  let pages = 1;
  for (const { key } of THREAT_CATEGORIES) {
    const section = response?.[key];
    pages = Math.max(pages, Math.ceil(Number(section?.Page_Count) || 0));
    for (const raw of Array.isArray(section?.Result) ? section.Result : []) {
      if (typeof raw !== 'object' || raw === null) continue;
      const id = `${key}:${idOf(raw as unknown as Raw)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const record = toRecord(raw as unknown as Raw, key, id);
      if (record.cities.length) records.push(record);
    }
  }
  return { records, pages };
}

export const cityKey = ({ city, country }: City): string => `${country}|${city.trim().toLowerCase()}`;

/** The lookup's answer for each city: `null` for one it doesn't know. */
export function readPositions(response: unknown): Map<string, Position | null> {
  const found = new Map<string, Position | null>();
  const places = (response as { places?: unknown } | null)?.places;
  for (const place of Array.isArray(places) ? (places as Raw[]) : []) {
    const { city, country, name, lat, lon } = place;
    if (typeof city !== 'string' || typeof country !== 'string') continue;
    const known = place.found === true && typeof lat === 'number' && typeof lon === 'number';
    found.set(
      cityKey({ city, country }),
      known
        ? { name: `${typeof name === 'string' && name ? name : city}, ${countryName(country.toLowerCase())}`, lat, lon }
        : null,
    );
  }
  return found;
}

/** The markers for the chosen kinds, each with its records newest first. */
export function threatPlaces(placed: readonly PlacedRecord[], categories: ReadonlySet<ThreatCategory>): ThreatPlace[] {
  const places = new Map<string, Position & { id: string; records: ThreatRecord[] }>();
  for (const { record, place } of placed) {
    if (!categories.has(record.category)) continue;
    const id = `${place.lat},${place.lon}`;
    const at = places.get(id);
    if (at) at.records.push(record);
    else places.set(id, { ...place, id, records: [record] });
  }
  for (const { records } of places.values()) records.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  return [...places.values()];
}

/** The one kind a place has, or `undefined` when it has several. */
export function onlyCategory({ records }: Pick<ThreatPlace, 'records'>): ThreatCategory | undefined {
  const [first] = records;
  return first && records.every(({ category }) => category === first.category) ? first.category : undefined;
}

function distanceKm(a: Position, b: Position): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const haversine =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(haversine));
}

/** For each group behind leaks in several places, the shortest lines that join them all. */
export function leakLinks(places: readonly ThreatPlace[]): ThreatLink[] {
  const groups = new Map<string, { actor: string; places: Set<ThreatPlace> }>();
  for (const place of places) {
    for (const { category, actors } of place.records) {
      if (category !== 'leak_model') continue;
      for (const actor of actors) {
        const key = actor.toLowerCase();
        const group = groups.get(key) ?? { actor, places: new Set() };
        group.places.add(place);
        groups.set(key, group);
      }
    }
  }

  const links: ThreatLink[] = [];
  for (const { actor, places: all } of groups.values()) {
    const [start, ...others] = all;
    // How near each place still to be joined is to those that are, and to which.
    const waiting = new Map(others.map((place) => [place, { from: start, km: distanceKm(start, place) }]));
    while (waiting.size) {
      const [to, { from }] = [...waiting].reduce((best, next) => (next[1].km < best[1].km ? next : best));
      waiting.delete(to);
      links.push({ id: `${actor}|${from.id}|${to.id}`, actor, from, to });
      for (const [place, nearest] of waiting) {
        const km = distanceKm(to, place);
        if (km < nearest.km) waiting.set(place, { from: to, km });
      }
    }
  }
  return links;
}

/**
 * The markers as GeoJSON: `i` is the place's index, `n` its number of records, and `lo` and `hi` the first
 * and last kind there. They are equal when there is only one, which still holds once places are clustered.
 */
export function threatGeoJson(places: readonly ThreatPlace[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places.map(({ lat, lon, records }, i) => {
      const kinds = records.map(({ category }) => INDEXES.get(category) ?? 0);
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lon, lat] },
        properties: { i, n: records.length, lo: Math.min(...kinds), hi: Math.max(...kinds) },
      };
    }),
  };
}

export function linksGeoJson(links: readonly ThreatLink[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: links.map(({ from, to }, i) => ({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: [[from.lon, from.lat], [to.lon, to.lat]] },
      properties: { i },
    })),
  };
}
