import { ENDPOINTS } from '@/constants/endpoints';
import { COUNTRY_LAYERS } from '@/constants/insights';
import { api } from '@/services/api';
import type { CountryLayer, CountryReport, HomeInsights, InsightGroup, InsightMetric, Insights } from '@/types/insights';
import { readCountries } from '@/utils/countries';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const readChange = (value: unknown) => readText(value) || null;

function readGroup(value: unknown): Insights[InsightGroup] {
  const metrics: Record<string, InsightMetric> = {};
  if (!isRecord(value)) return metrics;
  for (const [key, metric] of Object.entries(value)) {
    if (!isRecord(metric)) continue;
    const figure = metric.value;
    if (typeof figure !== 'number' && (typeof figure !== 'string' || !figure.trim())) continue;
    metrics[key] = {
      value: figure,
      changeDaily: readChange(metric.change_daily),
      changeWeekly: readChange(metric.change_weekly),
    };
  }
  return metrics;
}

/** A category's countries: each record counts once for every country it names, as on the web. */
function countCountries(records: unknown): CountryLayer['countries'] {
  const totals = new Map<string, number>();
  for (const record of Array.isArray(records) ? records : []) {
    if (!isRecord(record)) continue;
    const count = typeof record.count === 'number' ? record.count : 1;
    for (const code of readCountries(record.m_country)) totals.set(code, (totals.get(code) ?? 0) + count);
  }
  return [...totals].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count);
}

function readRange(value: unknown): string {
  if (!isRecord(value)) return '';
  const [from, to] = [readText(value.from), readText(value.to)];
  return from && to ? `${from},${to}` : '';
}

/** `GET /api/insight`: what each index holds and the countries its records name. The latest documents aren't used. */
export async function getInsights({ signal }: { signal?: AbortSignal } = {}): Promise<HomeInsights> {
  const response = await api.get<unknown>(ENDPOINTS.insight, { signal });
  const body = isRecord(response) ? response : {};
  const insights = isRecord(body.insights) ? body.insights : {};
  const byCategory = isRecord(body.country_insight) ? body.country_insight : {};
  const ranges = isRecord(body.country_insight_range) ? body.country_insight_range : {};
  return {
    metrics: {
      general: readGroup(insights.general),
      leak: readGroup(insights.leak),
      defacement: readGroup(insights.defacement),
    },
    layers: COUNTRY_LAYERS.map(({ key, label }) => ({
      key,
      label,
      range: readRange(ranges[key]),
      countries: countCountries(byCategory[key]),
    })).filter(({ countries }) => countries.length > 0),
    days: typeof body.country_insight_days === 'number' ? body.country_insight_days : null,
  };
}

export type CountryReportsQuery = { category: string; country: string; days: number | null };

/** `GET /api/insight/country`: a page of the records behind one country's figure. */
export async function getCountryReports(
  { category, country, days }: CountryReportsQuery,
  page: number,
  { signal }: { signal?: AbortSignal } = {},
): Promise<{ reports: CountryReport[]; hasMore: boolean }> {
  const params = [
    `category=${encodeURIComponent(category)}`,
    `country=${encodeURIComponent(country)}`,
    `page=${page}`,
    'limit=20',
    ...(days ? [`days=${days}`] : []),
  ];
  const response = await api.get<unknown>(`${ENDPOINTS.insightCountry}?${params.join('&')}`, { signal });
  const body = isRecord(response) ? response : {};
  const items = Array.isArray(body.items) ? body.items.filter(isRecord) : [];
  return {
    reports: items.map((item, index) => ({
      id: readText(item.m_hash) || `${page}-${index}`,
      title: readText(item.m_title) || readText(item.m_url) || 'Untitled report',
      company: readText(item.m_company_name),
      team: readText(item.m_team),
      network: readText(item.m_network),
      domains: Array.isArray(item.m_domain) ? item.m_domain.map(readText).filter(Boolean) : [],
    })),
    hasMore: body.has_more === true,
  };
}
