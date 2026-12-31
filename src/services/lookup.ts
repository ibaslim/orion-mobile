import type { Lookup } from '@/constants/lookups';
import { runScan, type ScanOptions } from '@/services/scan-job';
import type { LookupKey } from '@/types/lookup';
import type { Entity } from '@/utils/entity';

export type LookupResult = {
  entities: Entity[];
  scannedAt?: string;
};

/** Looks something up, to its end. */
export async function runLookup(lookup: Lookup, query: string, options?: ScanOptions): Promise<LookupResult> {
  const { answer, scannedAt } = await runScan(lookup.path, lookup.body(query), options);
  const seen = new Set<string>();
  const entities = lookup.read(answer).filter(({ id }) => !seen.has(id) && seen.add(id));
  return { entities, scannedAt };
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
