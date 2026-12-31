import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';
import { readGraph, type CtiGraph, type GraphQuery } from '@/utils/cti-graph';

/** Usually 1 to 3 seconds; a wide search took 5. */
const TIMEOUT_MS = 45_000;

/** The server's names for what a query is about (the web app's `buildGraphPayload`). */
function subject(query: GraphQuery) {
  switch (query.kind) {
    case 'category':
      return { data_point_type: 'cluster', model_type: 'cluster', query_value: query.category };
    case 'report':
      return { data_point_type: 'document', model_type: 'document', query_value: query.id };
    case 'entity':
      return { data_point_type: 'property', model_type: query.type, query_value: query.value };
    case 'search':
      return {
        data_point_type: 'property',
        model_type: 'all',
        query_value: query.text,
        ...(query.category === 'all' ? null : { scope_cluster: query.category }),
      };
  }
}

/** What is linked to a report, an entity, a category or a search, one step away. `limit` is how many reports. */
export async function getCtiGraph(query: GraphQuery, limit: number, { signal }: { signal?: AbortSignal } = {}): Promise<CtiGraph> {
  const body = { ...subject(query), edge: String(limit), depth: '1' };
  return readGraph(await api.post<unknown>(ENDPOINTS.search.graph, body, { signal, timeoutMs: TIMEOUT_MS }), query);
}
