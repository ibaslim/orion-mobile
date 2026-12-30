import { useEffect, useState, useSyncExternalStore } from 'react';

import { allFacilities, getFacilities, loadFacilities, subscribeFacilities } from '@/services/facilities';
import { searchFacilities } from '@/utils/facilities';

const SEARCH_DELAY_MS = 250;
/** As many as the web lists. */
const SEARCH_LIMIT = 8;

/** Geo Fencing's facilities, loaded the first time they are needed. */
export function useFacilities() {
  const state = useSyncExternalStore(subscribeFacilities, getFacilities, getFacilities);
  useEffect(() => void loadFacilities(), []);
  return state;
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
