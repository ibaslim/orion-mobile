import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';
import { toEntity, type Entity } from '@/utils/entity';

/** The server answers with its best matches only, up to this many, and has no further pages. */
export const WANTED_LIMIT = 100;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The records, wherever the answer holds them: the places the web's `fetchWantedList` looks. */
function readCards(response: unknown): unknown[] | undefined {
  if (!isRecord(response)) return undefined;
  const { cards_data: cards, data, result } = response;
  return [cards, isRecord(data) ? data.cards_data : undefined, isRecord(result) ? result.cards_data : result].find(
    Array.isArray,
  );
}

/** People, companies and others on sanctions and wanted lists that match a name or alias, best match first. */
export async function searchWantedList(query: string, { signal }: { signal?: AbortSignal } = {}): Promise<Entity[]> {
  const cards = readCards(await api.post<unknown>(ENDPOINTS.lookup.wanted, { text: { query } }, { signal }));
  // Never read an answer without a list as "no matches": that would clear someone who may be listed.
  if (!cards) throw new Error('The server’s answer had no results in it');
  const seen = new Set<string>();
  return cards.filter(isRecord).flatMap((raw, index) => {
    const entity = toEntity(raw, `entity-${index}`);
    if (seen.has(entity.id)) return [];
    seen.add(entity.id);
    return [entity];
  });
}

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
