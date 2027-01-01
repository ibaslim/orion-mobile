import type { Lookup } from '@/constants/lookups';
import { runScan, type ScanOptions } from '@/services/scan-job';
import type { LookupKey } from '@/types/lookup';
import type { Entity } from '@/utils/entity';

export type LookupResult = {
  entities: Entity[];
  scannedAt?: string;
  /** What the search couldn't do. */
  notes?: string[];
};

/** A running scan. `step` and `found`, what it is doing and has so far, are for lookups that show them. */
export type ScanProgress = { progress: number; step?: string; found?: Entity[] };

type LookupOptions = Pick<ScanOptions, 'signal' | 'fresh' | 'onEarlier'> & {
  onProgress?: (progress: ScanProgress) => void;
};

/** Its records, each once. */
function readOnce(lookup: Lookup, answer: unknown): Entity[] {
  const seen = new Set<string>();
  return lookup.read(answer).filter(({ id }) => !seen.has(id) && seen.add(id));
}

/** What a running scan has found, or undefined while it has no list yet. */
function foundSoFar(lookup: Lookup, answer: unknown): Entity[] | undefined {
  try {
    return readOnce(lookup, answer);
  } catch {
    return undefined;
  }
}

/** Looks something up, to its end. */
export async function runLookup(lookup: Lookup, query: string, options: LookupOptions = {}): Promise<LookupResult> {
  const { onProgress, ...rest } = options;
  const { long } = lookup;
  const { answer, scannedAt } = await runScan(lookup.path, lookup.body(query), {
    ...rest,
    pollMs: long?.pollMs,
    giveUpMs: long?.giveUpMs,
    onProgress: (progress, sofar) =>
      onProgress?.({ progress, step: long?.step(sofar), found: long && foundSoFar(lookup, sofar) }),
  });
  return { entities: readOnce(lookup, answer), scannedAt, notes: lookup.notes?.(answer) };
}

let opened: { lookup: LookupKey; entity: Entity } | null = null;

export const holdEntity = (lookup: LookupKey, entity: Entity) => {
  opened = { lookup, entity };
};
export const heldEntity = (lookup: LookupKey, id: string) =>
  opened?.lookup === lookup && opened.entity.id === id ? opened.entity : null;
export const dropEntity = () => {
  opened = null;
};
