import { ENDPOINTS } from '@/constants/endpoints';
import { wait } from '@/lib/wait';
import { api } from '@/services/api';
import {
  isPending,
  readLiveAnswer,
  readLiveDetails,
  type Area,
  type LiveAnswer,
  type LiveKind,
} from '@/utils/live-tracking';

const POLL_MS = 3_000;
/** Details still pending after this many answers are given up on. */
const DETAIL_ATTEMPTS = 15;

/** The planes or ships in an area now. It asks once: the caller asks again. */
export async function fetchLive(kind: LiveKind, area: Area, signal: AbortSignal): Promise<LiveAnswer> {
  const response = await api.post<unknown>(ENDPOINTS.geo[kind], area, { signal });
  return readLiveAnswer(kind, response, Date.now());
}

/** Everything known about one plane, with its path, or one ship; `null` when the server has nothing. */
export async function fetchLiveDetails(kind: LiveKind, id: string, signal: AbortSignal) {
  const [path, body] =
    kind === 'planes' ? [ENDPOINTS.geo.plane, { icao24: id }] : ([ENDPOINTS.geo.ship, { mmsi: id }] as const);
  for (let attempt = 1; ; attempt++) {
    const response = await api.post<unknown>(path, body, { signal });
    const details = readLiveDetails(kind, response);
    if (details || !isPending(response) || attempt === DETAIL_ATTEMPTS) return details;
    await wait(POLL_MS, signal);
  }
}
