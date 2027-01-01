import { ENDPOINTS } from '@/constants/endpoints';
import { runScan, type ScanOptions, type ScanResponse } from '@/services/scan-job';
import { toEntity, type Entity } from '@/utils/entity';

/** The server answers with its best matches only, up to this many, and has no further pages. */
export const WANTED_LIMIT = 100;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The records, wherever the answer holds them: the places the web's `fetchWantedList` looks. */
function readEntities({ cards_data: cards, data, result }: ScanResponse): Entity[] | null {
  const found = [
    cards,
    isRecord(data) ? data.cards_data : undefined,
    isRecord(result) ? result.cards_data : result,
  ].find(Array.isArray);
  // Never read an answer without a list as "no matches": that would clear someone who may be listed.
  if (!found) return null;
  const seen = new Set<string>();
  return found.filter(isRecord).flatMap((raw, index) => {
    const entity = toEntity(raw, `entity-${index}`);
    if (seen.has(entity.id)) return [];
    seen.add(entity.id);
    return [entity];
  });
}

/** People, companies and others on sanctions and wanted lists that match a name or alias, best match first. */
export const searchWantedList = (query: string, options: ScanOptions = {}) =>
  runScan({
    ...options,
    endpoint: ENDPOINTS.lookup.wanted,
    body: { text: { query } },
    read: readEntities,
    failedMessage: 'The server’s answer had no results in it',
  });

/**
 * The record being opened. The server has no way to fetch one by its id, so the list hands it to the
 * Entity screen here. Kept in memory only, and dropped when the Wanted List closes.
 */
let opened: Entity | null = null;

export const holdEntity = (entity: Entity) => {
  opened = entity;
};
export const heldEntity = (id: string) => (opened?.id === id ? opened : null);
export const dropEntity = () => {
  opened = null;
};
