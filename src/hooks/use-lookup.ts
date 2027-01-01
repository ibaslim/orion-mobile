import { useEffect } from 'react';

import type { Lookup } from '@/constants/lookups';
import { useScan } from '@/hooks/use-scan';
import { dropEntity, runLookup, type LookupResult, type ScanProgress } from '@/services/lookup';

/** An Entity Lookup module's search. */
export function useLookup(lookup: Lookup) {
  useEffect(() => dropEntity, []);
  return useScan<LookupResult, ScanProgress>((query, options) => runLookup(lookup, query, options));
}
