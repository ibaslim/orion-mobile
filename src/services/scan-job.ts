import { ENDPOINTS } from '@/constants/endpoints';
import { wait } from '@/lib/wait';
import { api, isApiError } from '@/services/api';

export type ScanOptions = {
  signal?: AbortSignal;
  /** Scans again rather than showing the earlier scan. */
  fresh?: boolean;
  /** The same was scanned before: resolves to whether to scan again. Without this, the earlier scan is used. */
  onEarlier?: (scannedAt?: string) => Promise<boolean>;
  /** The scan is running. `progress` is 0 to 100, `answer` what it has so far. */
  onProgress?: (progress: number, answer: unknown) => void;
  /** Whether an answer marked as failed is a result all the same, such as "this record doesn't exist". */
  accepts?: (answer: unknown) => boolean;
  /** For long scans: how often to ask, and how long to follow them. */
  pollMs?: number;
  giveUpMs?: number;
};

/** `scannedAt` is set when the answer is an earlier scan's: when that one ended. */
export type ScanResult = { answer: unknown; scannedAt?: string };

const POLL_MS = 2000;
/** Followed for this long at most, unless told otherwise, so a stuck scan can't be asked about for ever. */
const GIVE_UP_MS = 5 * 60 * 1000;
/** Asking about a scan may fail this many times in a row, such as while the phone changes network. */
const MAX_MISSES = 3;

const RUNNING = ['pending', 'queued', 'running', 'started', 'processing', 'busy'];
const FAILED = ['error', 'failed', 'failure', 'cancelled', 'expired'];

type Loose = Record<string, unknown>;
const asRecord = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const lower = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : '');
const textOf = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
/** The server's times are UTC, but leave that out: the phone would take them for its own time. */
const utc = (time: string | undefined) => (time && !/(z|[+-]\d\d:?\d\d)$/i.test(time) ? `${time}Z` : time);

/** A scan's own state, which can be in the answer or in the result inside it. */
function stateOf(answer: unknown) {
  const outer = asRecord(answer);
  const inner = asRecord(outer.result);
  const statuses = [lower(outer.status), lower(inner.status)];
  const step = lower(inner.step ?? outer.step);
  const stopped = step === 'failed';
  return {
    failed: stopped || statuses.some((status) => FAILED.includes(status)),
    // A job that hasn't started has an empty answer.
    running: Object.keys(outer).length === 0 || statuses.some((status) => RUNNING.includes(status)),
    progress: Math.min(Math.max(Number(inner.progress ?? outer.progress) || 0, 0), 100),
    // Some scans run one at a time for each user.
    problem: step.startsWith('replaced by') ? 'Another scan took its place. Try again.' : textOf(outer.detail) ?? textOf(outer.message) ?? textOf(inner.message) ?? textOf(inner.error_message),
  };
}

const jobPath = (id: string) => `${ENDPOINTS.scans.jobs}/${encodeURIComponent(id)}`;

/** The earlier scan the server offered, or undefined when it can't be used. */
async function earlierScan(id: string, signal?: AbortSignal): Promise<Loose | undefined> {
  try {
    const job = asRecord(await api.get<unknown>(jobPath(id), { signal }));
    return FAILED.includes(lower(job.status)) || stateOf(job.response).failed ? undefined : job;
  } catch (error) {
    // Deleted since, on the web.
    if (isApiError(error) && error.code === 'NOT_FOUND') return undefined;
    throw error;
  }
}

export async function runScan(path: string, body: unknown, options: ScanOptions = {}): Promise<ScanResult> {
  const { signal, fresh = false, onEarlier, onProgress, accepts, pollMs = POLL_MS, giveUpMs = GIVE_UP_MS } = options;
  const start = (again: boolean) => api.post<unknown>(path, body, { signal, query: again ? { force_new: true } : undefined });

  let answer = await start(fresh);
  let id = textOf(asRecord(answer).scan_id);
  let scannedAt: string | undefined;

  if (asRecord(answer).requires_confirmation) {
    const previous = asRecord(asRecord(answer).previous_scan);
    const status = lower(previous.status);
    id = FAILED.includes(status) ? undefined : textOf(previous.scan_id);
    // One still running is followed to its end: there is nothing to choose.
    const again = id && !RUNNING.includes(status) && (await onEarlier?.(utc(textOf(previous.completed_at))));
    const job = id && !again ? await earlierScan(id, signal) : undefined;
    if (job) {
      answer = job.response;
      scannedAt = utc(textOf(job.completed_at));
    } else {
      answer = await start(true);
      id = textOf(asRecord(answer).scan_id);
    }
  }

  const started = Date.now();
  let misses = 0;
  for (;;) {
    const { failed, running, progress, problem } = stateOf(answer);
    if (failed && !accepts?.(answer)) throw new Error(problem ?? 'The scan didn’t finish. Try again.');
    if (!running) return { answer, scannedAt };
    if (Date.now() - started > giveUpMs) {
      throw new Error('This is taking longer than usual. The scan is still running, so try again in a few minutes.');
    }
    onProgress?.(progress, answer);
    await wait(pollMs, signal);
    try {
      answer = id ? (asRecord(await api.post<unknown>(`${jobPath(id)}/poll`, {}, { signal })).response ?? {}) : await start(false);
      misses = 0;
    } catch (error) {
      const passing = isApiError(error) && (error.kind === 'network' || error.kind === 'timeout');
      if (signal?.aborted || !passing || ++misses > MAX_MISSES) throw error;
    }
  }
}
