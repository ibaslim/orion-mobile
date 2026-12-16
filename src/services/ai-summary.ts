import { ENDPOINTS } from '@/constants/endpoints';
import { wait } from '@/lib/wait';
import { api } from '@/services/api';

type Loose = Record<string, unknown>;
const asRecord = (value: unknown): Loose | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : null;

const PENDING = ['pending', 'processing', 'running', 'busy', 'queued', 'in_progress'];
const FAILED = ['error', 'failed', 'failure'];

const POLL_MS = 2_000;
/** A summary still pending after this long is given up on. */
const GIVE_UP_MS = 10 * 60 * 1_000;

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(toText).join('\n');
  const record = asRecord(value);
  return record ? toText(record.response ?? record.result ?? record.text ?? JSON.stringify(record)) : String(value);
}

/**
 * An AI summary of a report's content, as the web's `pollNexusSummary`: the same
 * `POST /api/nlp/summarize/ai` is sent every 2 s until the answer is no longer pending. `onStep` gets
 * the progress text a pending answer carries.
 */
export async function summarize(
  content: string,
  { signal, onStep }: { signal?: AbortSignal; onStep?: (step: string) => void } = {},
): Promise<string> {
  const started = Date.now();
  for (;;) {
    const response = asRecord(await api.post<unknown>(ENDPOINTS.ai.summarize, { data: [content] }, { signal })) ?? {};
    const result = asRecord(response.result);
    const status = toText(result?.status ?? response.status)
      .trim()
      .toLowerCase();

    if (!PENDING.includes(status)) {
      if (FAILED.includes(status)) throw new Error('The summary couldn’t be generated');
      const outer = response.summary ?? response.message ?? response.text;
      const summary = toText(
        result
          ? (result.response ?? result.summary ?? result.result ?? result.text ?? outer)
          : (response.result ?? outer),
      ).trim();
      if (!summary) throw new Error('No summary available');
      return summary;
    }

    if (Date.now() - started > GIVE_UP_MS) throw new Error('The summary took too long');
    const step = result?.step ?? response.step ?? result?.progress ?? response.progress ?? status;
    onStep?.(toText(step).trim());
    await wait(POLL_MS, signal);
  }
}
