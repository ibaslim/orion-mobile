import { api } from '@/services/api';
import { ENDPOINTS } from '@/constants/endpoints';

/**
 * The layout each report type opens in, as the web's report routes (`app.routes.ts`): social and
 * chat use the chat report; defacement its own facts in the general layout; breach (leak, tracking, news), strategic (generic), marketplace, exploit,
 * APT and malware the general report. Only the types the app has a
 * layout for are listed; a result's type comes from `reportType` on its card (the web's
 * `CONSOLIDATED_SEARCH_TYPE`).
 */
export const REPORT_LAYOUTS = {
  social: 'chat',
  chat: 'chat',
  breach: 'general',
  /** Leak, tracking and news records opened from News and Feed. */
  news: 'general',
  strategic: 'general',
  marketplace: 'general',
  exploit: 'general',
  apt: 'general',
  malware: 'general',
  defacement: 'general',
} as const;

export type ReportType = keyof typeof REPORT_LAYOUTS;
export type ReportLayout = (typeof REPORT_LAYOUTS)[ReportType];

export const hasReport = (type: string | undefined): type is ReportType => !!type && type in REPORT_LAYOUTS;

export type RawReport = Record<string, unknown>;

/**
 * One record's full report: `GET /api/search/<type>/<id>`, which the web reads as the record
 * itself. A list or a `{ Result }` wrapper is unwrapped in case the server sends one.
 */
export async function getReport(type: ReportType, id: string, { signal }: { signal?: AbortSignal } = {}) {
  const data = await api.get<unknown>(`${ENDPOINTS.search.report}/${type}/${encodeURIComponent(id)}`, { signal });
  const inner = Array.isArray(data) ? data[0] : isRecord(data) && 'Result' in data ? data.Result : data;
  const record = Array.isArray(inner) ? inner[0] : inner;
  if (!isRecord(record)) throw new Error('The report came back empty');
  return record;
}

function isRecord(value: unknown): value is RawReport {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
