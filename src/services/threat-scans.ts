/**
 * The scans a Deep Search starts next to its results: the web app's "Threats Scans Report"
 * (`pages/root-searches/dashboard-consolidated/consolidated-scan` and its `consolidated.api.service`,
 * with the job polling of `shared/services/scan-notification.service` in OrionIntelligence-web).
 *
 * From the search text:
 * - a GitHub link gets a **repo** scan, a domain a **basic** and an **SEO** scan, each a scan job:
 *   `POST /api/urlscan/domain?force_new=true` starts it and `POST /api/scan-jobs/<id>/poll` follows it
 *   every 5 s until it is done; the result is a grade;
 * - a single word, domain or email gets **live** lookups (`/api/dynamic/*`: profiles on social sites,
 *   accounts for an email, cracked apps), each asked again every 2 s while it answers pending.
 * The web also scans the entities set in its settings; the app has no such settings, so only the text.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';

export type DomainScanKind = 'basic' | 'seo' | 'repo';
export type ScanKind = DomainScanKind | 'liveapi';

/** One live lookup, as the web builds it from the search text. */
export type LiveLookup = { type: 'user' | 'social' | 'cracked' | 'software'; q1: string; q2?: string };

export type ScanPlan = {
  /** The search text, as the report's title names it. */
  target: string;
  /** The scans in the order they run (the web's `expectedTypes`). */
  kinds: ScanKind[];
  domain?: string;
  repo?: string;
  live: LiveLookup[];
};

/** A finished basic, SEO or repo scan: its grade ("—" when none), or why it failed. */
export type DomainScanResult = { kind: DomainScanKind; target: string; grade: string; error?: string };

/** One profile or listing a live lookup found. */
export type LiveFinding = { platform: string; profile: string; url: string };

const DOMAIN_POLL_MS = 5000;
const LIVE_POLL_MS = 2000;
/** A scan still pending after this long is given up on, so a stuck job can't poll forever. */
const GIVE_UP_MS = 10 * 60 * 1000;

const LABEL = /^[a-z0-9-]+$/i;

/** The web's `isDomainName`: dot-separated labels and a letters-only top-level domain. */
function isDomain(value: string): boolean {
  const domain = value.trim();
  if (!domain || domain.length > 253 || domain.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  const tld = labels[labels.length - 1];
  if (tld.length < 2 || tld.length > 63 || !/^[a-z]+$/i.test(tld)) return false;
  return labels.every(
    (label) =>
      label.length > 0 && label.length <= 63 && LABEL.test(label) && !label.startsWith('-') && !label.endsWith('-'),
  );
}

/** The web's `extractLiveApiEntities`: what a single word, address or email is looked up as. */
function liveLookups(text: string): LiveLookup[] {
  if (!text || /\s/.test(text)) return [];
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    const username = text.split('@')[0];
    return [
      { type: 'user', q1: username, q2: text },
      { type: 'social', q1: username },
    ];
  }
  const lookups: LiveLookup[] = [];
  if (text.includes('play.google.com/store/apps')) lookups.push({ type: 'cracked', q1: text });
  let name: string;
  try {
    const host = new URL(text).hostname.replace('www.', '');
    name = host.split('.')[0];
  } catch {
    name = text.includes('.') ? text.split('.')[0] : text;
  }
  if (name) lookups.push({ type: 'social', q1: name });
  return lookups;
}

/** What to scan for a search, or null when the text gives nothing to scan (several words, say). */
export function planThreatScans(query: string): ScanPlan | null {
  const target = query.trim();
  if (!target) return null;
  const host = target.replace(/^https?:\/\//i, '').split('/')[0];
  const repo = target.includes('github') ? target : undefined;
  const domain = !repo && isDomain(host) ? target : undefined;
  const live = liveLookups(target);

  const kinds: ScanKind[] = [];
  if (repo) kinds.push('repo');
  if (domain) kinds.push('basic', 'seo');
  if (live.length) kinds.push('liveapi');
  return kinds.length ? { target, kinds, domain, repo, live } : null;
}

// --- Reading the server's loosely shaped answers, as the web's scan service does ---

type Loose = Record<string, unknown>;
const asRecord = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const lower = (value: unknown) => (typeof value === 'string' ? value.toLowerCase() : '');

/** A job's own status and progress, from the answer or the result nested in it. */
function readStatus(response: unknown) {
  const record = asRecord(response);
  const nested = asRecord(record.result);
  return {
    status: lower(nested.status ?? record.status ?? record.scan_status),
    step: lower(nested.step ?? record.step),
    progress: Number(nested.progress ?? record.progress),
  };
}

const RUNNING = ['pending', 'busy', 'queued', 'running', 'started', 'processing', 'scanning', 'in_progress'];

/** The web's `isPendingResponse`: still working, unless it says it reached 100% and finished. */
function isPending(response: unknown): boolean {
  const { status, step, progress } = readStatus(response);
  if (progress >= 100 && /done|complete|success/.test(step)) return false;
  return RUNNING.includes(status) || RUNNING.slice(2).some((value) => step.includes(value));
}

const isFailed = (response: unknown) => {
  const record = asRecord(response);
  return ['error', 'failed', 'failure'].includes(readStatus(response).status) || !!record.error || !!record.detail;
};

/** The progress a pending answer reports, 0 to 100, when it reports one. */
function progressOf(response: unknown): number | undefined {
  const { progress } = readStatus(response);
  return Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : undefined;
}

/** Waits, or stops early (rejecting) when the search is replaced. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    const stop = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener('abort', stop, { once: true });
  });
}

type ScanOptions = { signal?: AbortSignal; onProgress?: (progress: number) => void };

/**
 * A scan job's state from its stored answer, as the web's `statusFromResponse`: finished (done,
 * partial or failed) or not yet. An empty answer means it is still queued.
 */
function jobFinished(response: unknown, scanStatus?: unknown): boolean {
  const named = lower(scanStatus);
  if (['partial', 'done', 'error', 'cancelled', 'expired'].includes(named)) return true;
  if (['queued', 'running'].includes(named) && Object.keys(asRecord(response)).length === 0) return false;
  const { status, step, progress } = readStatus(response);
  if (['error', 'failed', 'failure', 'partial', 'done', 'success', 'completed', 'complete'].includes(status))
    return true;
  if (status === 'queued') return false;
  if (['pending', 'busy', 'running', 'started'].includes(status))
    return progress >= 100 && /done|complete|success/.test(step);
  return Object.keys(asRecord(response)).length > 0;
}

/**
 * One basic, SEO or repo scan, to its end, as the web's `runApiScanAsResponse`:
 * - it is started as a new job each time (`force_new`, so the server never asks whether to reuse an
 *   older scan);
 * - SEO and repo scans are started again every 5 s until the answer carries the report (`meta`);
 * - an answer with a `scan_id` is a job, followed with `scan-jobs/<id>/poll` every 5 s until it ends;
 * - an answer without one that is still pending is asked for again.
 * The grade is in the final answer's `result`. A failure is reported on the row, not thrown.
 */
export async function runDomainScan(
  kind: DomainScanKind,
  target: string,
  { signal, onProgress }: ScanOptions = {},
): Promise<DomainScanResult> {
  const started = Date.now();
  const tookTooLong = () => Date.now() - started > GIVE_UP_MS;
  const start = () =>
    api.post<unknown>(
      ENDPOINTS.scans.urlscanDomain,
      { domain: target, scanType: kind },
      { query: { force_new: true }, signal },
    );
  const report = (response: unknown) => {
    const progress = progressOf(response);
    if (progress !== undefined) onProgress?.(progress);
  };
  const failure = (response: unknown): DomainScanResult => {
    const record = asRecord(response);
    const detail = record.detail ?? record.message ?? asRecord(record.result).message;
    return {
      kind,
      target,
      grade: '—',
      error: typeof detail === 'string' && detail ? detail : `The ${kind} scan failed`,
    };
  };

  try {
    let response = await start();
    for (;;) {
      if (tookTooLong()) return { kind, target, grade: '—', error: 'The scan took too long' };
      if (isFailed(response)) return failure(response);

      if ((kind === 'seo' || kind === 'repo') && !asRecord(asRecord(response).result).meta) {
        report(response);
        await wait(DOMAIN_POLL_MS, signal);
        response = await start();
        continue;
      }

      const scanId = asRecord(response).scan_id;
      if (scanId) {
        let scanStatus = asRecord(response).scan_status;
        while (!jobFinished(response, scanStatus)) {
          if (tookTooLong()) return { kind, target, grade: '—', error: 'The scan took too long' };
          report(response);
          await wait(DOMAIN_POLL_MS, signal);
          const poll = asRecord(
            await api.post<unknown>(
              `${ENDPOINTS.scans.jobs}/${encodeURIComponent(String(scanId))}/poll`,
              {},
              { signal },
            ),
          );
          response = poll.response ?? response;
          scanStatus = undefined;
        }
        if (isFailed(response)) return failure(response);
      } else if (isPending(response)) {
        report(response);
        await wait(DOMAIN_POLL_MS, signal);
        response = await start();
        continue;
      }

      const grade = asRecord(asRecord(response).result).grade;
      return { kind, target, grade: typeof grade === 'string' && grade ? grade : '—' };
    }
  } catch (error) {
    if (signal?.aborted) throw error;
    const detail = asRecord(error).message;
    return {
      kind,
      target,
      grade: '—',
      error: typeof detail === 'string' && detail ? detail : `The ${kind} scan failed`,
    };
  }
}

/** The cards a live lookup answers with, wherever in the answer they are. */
function readCards(response: unknown): Loose[] {
  const record = asRecord(response);
  const nested = asRecord(record.result);
  const data = asRecord(record.data);
  const candidates = [nested.result, record.result, record.cards_data, data.cards_data, nested.cards_data, data.result];
  const cards = candidates.find(Array.isArray);
  return Array.isArray(cards) ? cards.map(asRecord) : [];
}

/** The web's `shouldContinueLivePolling`: pending, unless it says it failed before starting. */
function liveStillPending(response: unknown): boolean {
  const record = asRecord(response);
  const nested = asRecord(record.result);
  const pending = record.status === 'pending' || nested.status === 'busy' || nested.status === 'pending';
  const failed =
    (record.status === 'pending' || nested.status === 'pending') &&
    Number(nested.progress ?? record.progress) === 0 &&
    (nested.step ?? record.step) === 'failed';
  return pending && !failed;
}

const LIVE_BODY: Record<LiveLookup['type'], (lookup: LiveLookup) => unknown> = {
  user: ({ q1, q2 }) => ({ text: { username: q1, email: q2 } }),
  social: ({ q1 }) => ({ text: { username: q1 } }),
  cracked: ({ q1 }) => ({ text: { playstore: q1 } }),
  software: ({ q1 }) => ({ text: { name: q1 } }),
};

/** One live lookup, to its end. A failed one finds nothing rather than failing the report, as on the web. */
async function runLiveLookup(lookup: LiveLookup, signal?: AbortSignal): Promise<LiveFinding[]> {
  const started = Date.now();
  const ask = () => api.post<unknown>(ENDPOINTS.scans.live[lookup.type], LIVE_BODY[lookup.type](lookup), { signal });
  try {
    let response = await ask();
    while (liveStillPending(response) && Date.now() - started < GIVE_UP_MS) {
      await wait(LIVE_POLL_MS, signal);
      response = await ask();
    }
    return readCards(response).flatMap((card) => {
      const url = String(card.m_url ?? card.m_app_url ?? '');
      if (!url) return [];
      const platform = String(card.m_base_url || card.m_title || lookup.type);
      return [{ platform, profile: lookup.q1, url }];
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    return [];
  }
}

/** Every live lookup of a plan at once; done when the last one is. */
export async function runLiveLookups(lookups: LiveLookup[], { signal }: ScanOptions = {}): Promise<LiveFinding[]> {
  const findings = await Promise.all(lookups.map((lookup) => runLiveLookup(lookup, signal)));
  return findings.flat();
}
