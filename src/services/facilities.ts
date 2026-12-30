/**
 * Geo Fencing's facilities: every one in the world, loaded once and kept in memory while the app runs.
 * The server has no smaller answer yet, and sends over 100 MB, so leaving the screen doesn't stop the
 * download: coming back finds it done. Which types are shown is kept here too.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { FACILITY_TYPES, type FacilityType } from '@/constants/facilities';
import { subscribeTenantDomain } from '@/lib/tenant-domain';
import { api, getSessionState, subscribeSession } from '@/services/api';
import { toFacility, toGeoJson, type Facility } from '@/utils/facilities';

/** Records in each line the server sends, as the web asks. */
const LINE_SIZE = 100;
/** How often the counts on screen follow the download. */
const PROGRESS_MS = 750;
/** While loading, the map is given its points again only once there are this many times more: each time costs. */
const REDRAW_GROWTH = 1.3;
/** Lets a tapped filter show before the points are put together. */
const REDRAW_DELAY_MS = 30;

export type FacilitiesState = {
  status: 'idle' | 'loading' | 'done' | 'error';
  error?: unknown;
  /** Loaded so far. */
  total: number;
  counts: Readonly<Partial<Record<FacilityType, number>>>;
  /** The types shown on the map. None at first, as on the web. */
  types: ReadonlySet<FacilityType>;
  /** Facilities of those types as GeoJSON. */
  mapData: string;
};

const NO_TYPES: ReadonlySet<FacilityType> = new Set();
const EMPTY: FacilitiesState = { status: 'idle', total: 0, counts: {}, types: NO_TYPES, mapData: toGeoJson([], NO_TYPES) };

let facilities: Facility[] = [];
let state = EMPTY;
let request: AbortController | null = null;
let redraw: ReturnType<typeof setTimeout> | undefined;
/** How many facilities the map was last given. */
let drawn = 0;
const listeners = new Set<() => void>();

function update(next: Partial<FacilitiesState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const getFacilities = () => state;
export function subscribeFacilities(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const facilityAt = (index: number): Facility | undefined => facilities[index];
/** The list itself, for searching. It grows while loading. */
export const allFacilities = (): readonly Facility[] => facilities;

export function countShown({ types, counts }: Pick<FacilitiesState, 'types' | 'counts'>): number {
  let shown = 0;
  for (const type of types) shown += counts[type] ?? 0;
  return shown;
}

function drawMap() {
  clearTimeout(redraw);
  redraw = setTimeout(() => {
    drawn = countShown(state);
    update({ mapData: toGeoJson(facilities, state.types) });
  }, REDRAW_DELAY_MS);
}

export function showFacilityTypes(types: Iterable<FacilityType>) {
  update({ types: new Set(types) });
  drawMap();
}

export const showAllFacilityTypes = () => showFacilityTypes(FACILITY_TYPES.map(({ key }) => key));

export function toggleFacilityType(type: FacilityType) {
  const types = new Set(state.types);
  if (!types.delete(type)) types.add(type);
  showFacilityTypes(types);
}

function parseLine(line: string): unknown[] {
  try {
    const records: unknown = JSON.parse(line);
    return Array.isArray(records) ? records : [];
  } catch {
    // An empty or cut-off line: the rest of the list is still good.
    return [];
  }
}

/** Loads the facilities, unless they are loaded or on their way. After an error it starts again. */
export async function loadFacilities() {
  if (state.status === 'loading' || state.status === 'done') return;
  const controller = new AbortController();
  request = controller;
  facilities = [];
  drawn = 0;
  const counts: Partial<Record<FacilityType, number>> = {};
  let shownAt = Date.now();
  const progress = () => ({ total: facilities.length, counts: { ...counts } });
  update({ status: 'loading', error: undefined, ...progress() });

  try {
    await api.postStream(
      ENDPOINTS.geo.facilities,
      { size: LINE_SIZE },
      (line) => {
        if (controller.signal.aborted) return;
        for (const record of parseLine(line)) {
          const facility = toFacility(record);
          if (!facility) continue;
          facilities.push(facility);
          counts[facility.type] = (counts[facility.type] ?? 0) + 1;
        }
        if (Date.now() - shownAt < PROGRESS_MS) return;
        shownAt = Date.now();
        update(progress());
        if (countShown(state) > drawn * REDRAW_GROWTH) drawMap();
      },
      { signal: controller.signal },
    );
    if (controller.signal.aborted) return;
    update({ status: 'done', ...progress() });
  } catch (error) {
    if (controller.signal.aborted) return;
    update({ status: 'error', error, ...progress() });
  }
  drawMap();
}

function clearFacilities() {
  if (state === EMPTY) return;
  request?.abort();
  clearTimeout(redraw);
  facilities = [];
  drawn = 0;
  state = EMPTY;
  listeners.forEach((listener) => listener());
}

// They came from one server, for one signed-in user.
subscribeTenantDomain(clearFacilities);
subscribeSession(() => {
  if (getSessionState().status === 'signed_out') clearFacilities();
});
