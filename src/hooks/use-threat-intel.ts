import { useEffect, useSyncExternalStore } from 'react';

import { getThreatIntel, openThreatIntel, subscribeThreatIntel } from '@/services/threat-intel';
import { leakLinks, threatPlaces } from '@/utils/threat-intel';

/** Geo Fencing's threat intel, with the markers and lines for the kinds shown. Nothing loads until one is. */
export function useThreatIntel() {
  const state = useSyncExternalStore(subscribeThreatIntel, getThreatIntel, getThreatIntel);
  useEffect(openThreatIntel, []);
  const places = threatPlaces(state.placed, state.categories);
  return { state, places, links: leakLinks(places) };
}
