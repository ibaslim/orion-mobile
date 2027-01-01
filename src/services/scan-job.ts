/**
 * Entity Lookup's scans. The server keeps each as a job: a finished one answers at once, a slow one is
 * polled, and something scanned before is answered with a question instead of a result.
 * Every scan there goes through `runScan`, with `useScan` and `PreviousScanDialog` on its screen.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { wait } from '@/lib/wait';
import { api } from '@/services/api';

export type ScanResponse = Record<string, unknown>;

/** What was scanned before: the server asks whether to show that scan (`scanId`) or run a new one. */
export type PreviousScan = { scanId: string; message: string };

export type ScanAnswer<T> = { result: T } | { previous: PreviousScan };

/** What the user chose when asked: a new scan, or the stored one with this id. */
export type ScanChoice = 'new' | { scanId: string };

export type ScanOptions = { signal?: AbortSignal; choice?: ScanChoice };

const POLL_MS = 2_000;
/** A scan still pending after this long is given up on, so a stuck job can't poll forever. */
const GIVE_UP_MS = 3 * 60_000;

const PENDING = ['pending', 'processing', 'running', 'busy', 'queued', 'started'];
const FAILED = ['error', 'failed', 'failure', 'cancelled', 'expired'];

export const asRecord = (value: unknown): ScanResponse =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as ScanResponse) : {};

const statusOf = (response: ScanResponse) =>
  String(asRecord(response.result).status ?? response.status ?? response.scan_status ?? '').toLowerCase();

function previousScan(response: ScanResponse): PreviousScan {
  const id = asRecord(response.previous_scan).scan_id;
  if (!id) throw new Error('The earlier scan couldn’t be found. Try again.');
  const message = typeof response.message === 'string' ? response.message : '';
  return {
    scanId: String(id),
    message:
      message || 'You already scanned this before. Do you want to use the previous result or run a new scan?',
  };
}

type ScanRequest<T> = ScanOptions & {
  endpoint: string;
  body: unknown;
  /** Reads the finished answer. Null when there is no result in it, which counts as a failed scan. */
  read: (response: ScanResponse) => T | null;
  failedMessage: string;
  /** For a scan the server may take long to answer. */
  timeoutMs?: number;
};

/** One scan to its end, or the question when it was done before: ask again with the user's `choice`. */
export async function runScan<T>({
  endpoint,
  body,
  read,
  failedMessage,
  timeoutMs,
  signal,
  choice,
}: ScanRequest<T>): Promise<ScanAnswer<T>> {
  const started = Date.now();
  const poll = async (id: string): Promise<ScanResponse> => {
    const job = asRecord(
      await api.post<unknown>(`${ENDPOINTS.scans.jobs}/${encodeURIComponent(id)}/poll`, {}, { signal, timeoutMs }),
    );
    // Nothing stored yet means it is still queued.
    return job.response ? asRecord(job.response) : { status: 'queued' };
  };

  let scanId = '';
  let response: ScanResponse;
  if (choice && choice !== 'new') {
    // Polling a finished job only reads what it stored.
    scanId = choice.scanId;
    response = await poll(scanId);
  } else {
    const query = choice === 'new' ? { force_new: true } : undefined;
    response = asRecord(await api.post<unknown>(endpoint, body, { signal, timeoutMs, query }));
    if (response.requires_confirmation === true) return { previous: previousScan(response) };
    scanId = response.scan_id ? String(response.scan_id) : '';
  }

  while (PENDING.includes(statusOf(response))) {
    if (!scanId || Date.now() - started > GIVE_UP_MS) throw new Error('The scan took too long. Try again later.');
    await wait(POLL_MS, signal);
    response = await poll(scanId);
  }
  const result = FAILED.includes(statusOf(response)) ? null : read(response);
  if (result === null) throw new Error(failedMessage);
  return { result };
}
