import { useEffect, useState, useSyncExternalStore } from 'react';

import type { FacilityType } from '@/constants/facilities';
import { allFacilities, countShown, getFacilities, loadFacilities, subscribeFacilities } from '@/services/facilities';
import { searchFacilities } from '@/utils/facilities';

const SEARCH_DELAY_MS = 250;
/** As many as the web lists. */
const SEARCH_LIMIT = 8;

const getTypes = () => getFacilities().types;
const getMapData = () => getFacilities().mapData;
const getStatus = () => getFacilities().status;
const getShown = () => countShown(getFacilities());
const subscribeToNothing = () => () => undefined;

/**
 * Geo Fencing's facilities, loaded the first time they are needed. Without the counts on purpose: they
 * change more than once a second while loading, and drawing the whole map screen each time slowed the
 * download down. What shows a count reads it with one of the hooks below.
 */
export function useFacilities() {
  useEffect(() => void loadFacilities(), []);
  return {
    types: useFacilityTypes(),
    mapData: useSyncExternalStore(subscribeFacilities, getMapData, getMapData),
    status: useSyncExternalStore(subscribeFacilities, getStatus, getStatus),
  };
}

/** The types shown on the map. */
export const useFacilityTypes = () => useSyncExternalStore(subscribeFacilities, getTypes, getTypes);

/** Everything, as it loads: only for something small. */
export const useFacilitiesProgress = () => useSyncExternalStore(subscribeFacilities, getFacilities, getFacilities);

/** How many facilities the map shows. */
export const useShownCount = () => useSyncExternalStore(subscribeFacilities, getShown, getShown);

/** How many there are of a type, followed only while `live`: a closed sheet needn't be drawn again. */
export function useFacilityCount(type: FacilityType, live: boolean): number {
  const getCount = () => getFacilities().counts[type] ?? 0;
  return useSyncExternalStore(live ? subscribeFacilities : subscribeToNothing, getCount, getCount);
}

/** The facilities whose name has the text in it, as indexes for `facilityAt`; `null` until searched. */
export function useFacilitySearch(query: string): readonly number[] | null {
  const [found, setFound] = useState<{ query: string; indexes: number[] } | null>(null);
  useEffect(() => {
    if (!query.trim()) return;
    const timer = setTimeout(
      () => setFound({ query, indexes: searchFacilities(allFacilities(), query, SEARCH_LIMIT) }),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [query]);
  // The last matches stay while the next letters are typed, so the list doesn't blink.
  return query.trim() && found ? found.indexes : null;
}
