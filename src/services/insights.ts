import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';
import type { InsightGroup, InsightMetric, Insights } from '@/types/insights';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readChange = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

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

/** `GET /api/insight`: what each index holds. Only `insights` is read; the latest documents aren't used. */
export async function getInsights({ signal }: { signal?: AbortSignal } = {}): Promise<Insights> {
  const response = await api.get<unknown>(ENDPOINTS.insight, { signal });
  const insights = isRecord(response) && isRecord(response.insights) ? response.insights : {};
  return {
    general: readGroup(insights.general),
    leak: readGroup(insights.leak),
    defacement: readGroup(insights.defacement),
  };
}
