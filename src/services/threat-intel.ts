/**
 * Geo Fencing's threat intel: recent records of every kind that name a city, put on the map. Kept in memory
 * while the app runs, with the chosen kinds and period. The server sends all kinds together, over 20 MB in
 * five pages of several seconds each, so each page is drawn as it arrives and only what the map needs is kept.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import {
  THREAT_CATEGORIES,
  THREAT_PAGE_SIZE,
  THREAT_PAGES,
  THREAT_PERIOD,
  type ThreatCategory,
  type ThreatPeriod,
} from '@/constants/threat-intel';
import { subscribeTenantDomain } from '@/lib/tenant-domain';
import { api, getSessionState, subscribeSession } from '@/services/api';
import type { ConsolidatedSearchResponse } from '@/types/search';
import {
  cityKey,
  readPositions,
  readThreatPage,
  type City,
  type PlacedRecord,
  type Position,
  type ThreatRecord,
} from '@/utils/threat-intel';

/** Older than this, the records are loaded again when the map is next opened. */
const MAX_AGE_MS = 30 * 60_000;
/** Cities asked for at once, as on the web. */
const CITY_BATCH = 5_000;
const DAY_MS = 86_400_000;

export type ThreatState = {
  /** `error`: some or all of it didn't load. What did stays. */
  status: 'idle' | 'loading' | 'done' | 'error';
  error?: unknown;
  /** Records loaded, whether or not they could be put on the map. */
  loaded: number;
  placed: readonly PlacedRecord[];
  /** Placed records of each kind. */
  counts: Readonly<Partial<Record<ThreatCategory, number>>>;
  /** The kinds shown on the map. None at first, as on the web, and nothing loads until one is. */
  categories: ReadonlySet<ThreatCategory>;
  period: ThreatPeriod;
};

const EMPTY: ThreatState = {
  status: 'idle',
  loaded: 0,
  placed: [],
  counts: {},
  categories: new Set(),
  period: THREAT_PERIOD,
};

let state = EMPTY;
let request: AbortController | null = null;
let loadedAt = 0;
/** Every city looked up so far, `null` for those the server doesn't know. */
let positions = new Map<string, Position | null>();
const listeners = new Set<() => void>();

function update(next: Partial<ThreatState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const getThreatIntel = () => state;
export function subscribeThreatIntel(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function findCities(records: readonly ThreatRecord[], signal: AbortSignal) {
  const wanted = new Map<string, City>();
  for (const city of records.flatMap(({ cities }) => cities)) {
    const key = cityKey(city);
    if (!positions.has(key)) wanted.set(key, city);
  }
  const places = [...wanted.values()];
  for (let from = 0; from < places.length; from += CITY_BATCH) {
    const body = { places: places.slice(from, from + CITY_BATCH) };
    const found = readPositions(await api.post<unknown>(ENDPOINTS.geo.cities, body, { signal }));
    if (signal.aborted) return;
    found.forEach((position, key) => positions.set(key, position));
  }
}

function place(record: ThreatRecord): PlacedRecord | undefined {
  for (const city of record.cities) {
    const found = positions.get(cityKey(city));
    if (found) return { record, place: found };
  }
  return undefined;
}

/** "from,to" as days, the period's length up to today. */
function dateRange(period: ThreatPeriod): string {
  const day = (time: number) => new Date(time).toISOString().slice(0, 10);
  return `${day(Date.now() - Number(period) * DAY_MS)},${day(Date.now())}`;
}

/** Loads the period from the start, in place of what is there. */
async function load() {
  request?.abort();
  const controller = new AbortController();
  const { signal } = controller;
  request = controller;
  const seen = new Set<string>();
  const counts: Partial<Record<ThreatCategory, number>> = {};
  const daterange = dateRange(state.period);
  update({ status: 'loading', error: undefined, loaded: 0, placed: [], counts: {} });

  const loadPage = async (page: number) => {
    const response = await api.post<ConsolidatedSearchResponse>(
      ENDPOINTS.geo.threats,
      { q: '', page, location_only: true, platform_result_count: THREAT_PAGE_SIZE, daterange },
      { signal },
    );
    const { records, pages } = readThreatPage(response, seen);
    await findCities(records, signal);
    if (signal.aborted) return 0;
    const placed = records.map(place).filter((item) => item !== undefined);
    for (const { record } of placed) counts[record.category] = (counts[record.category] ?? 0) + 1;
    update({ loaded: seen.size, placed: [...state.placed, ...placed], counts: { ...counts } });
    return pages;
  };

  try {
    const pages = Math.min(await loadPage(1), THREAT_PAGES);
    const later = Array.from({ length: Math.max(0, pages - 1) }, (_, index) => loadPage(index + 2));
    // One that fails doesn't stop the others from being shown.
    const failed = (await Promise.allSettled(later)).find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
    if (signal.aborted) return;
    loadedAt = Date.now();
    update({ status: 'done' });
  } catch (error) {
    if (!signal.aborted) update({ status: 'error', error });
  }
}

/** Starts loading if something is to be shown and it isn't there yet, or is old. */
export function openThreatIntel() {
  if (!state.categories.size || state.status === 'loading') return;
  if (state.status === 'done' && Date.now() - loadedAt < MAX_AGE_MS) return;
  void load();
}

export const retryThreatIntel = () => void load();

export function showThreatCategories(categories: Iterable<ThreatCategory>) {
  update({ categories: new Set(categories) });
  if (state.categories.size && state.status === 'idle') void load();
}

export const showAllThreatCategories = () => showThreatCategories(THREAT_CATEGORIES.map(({ key }) => key));

export function toggleThreatCategory(category: ThreatCategory) {
  const categories = new Set(state.categories);
  if (!categories.delete(category)) categories.add(category);
  showThreatCategories(categories);
}

export function setThreatPeriod(period: ThreatPeriod) {
  if (period === state.period) return;
  request?.abort();
  update({ ...EMPTY, categories: state.categories, period });
  if (state.categories.size) void load();
}

function clearThreatIntel() {
  if (state === EMPTY) return;
  request?.abort();
  positions = new Map();
  state = EMPTY;
  listeners.forEach((listener) => listener());
}

// They came from one server, for one signed-in user.
subscribeTenantDomain(clearThreatIntel);
subscribeSession(() => {
  if (getSessionState().status === 'signed_out') clearThreatIntel();
});
