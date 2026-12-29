import { INSIGHT_SECTIONS } from '@/constants/insights';
import type { InsightMetric, Insights } from '@/types/insights';

export const formatValue = (value: string | number) =>
  typeof value === 'number' ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : value;

/** "148K", "87.2K", "1.2M"; small counts in full. */
export function formatShort(count: number): string {
  const [unit, suffix] = count >= 999_500 ? [1_000_000, 'M'] : count >= 1000 ? [1000, 'K'] : [1, ''];
  const value = count / unit;
  return `${value >= 100 || unit === 1 ? Math.round(value) : Number(value.toFixed(1))}${suffix}`;
}

/** "+0.75%" as a fraction, or null when it isn't one. */
function readPercent(change: string | null): number | null {
  const value = change?.trim().endsWith('%') ? Number(change.trim().slice(0, -1)) : NaN;
  return Number.isFinite(value) ? value / 100 : null;
}

/** The change of several counts together: what they are now against what each was before. */
function changeOfAll(metrics: readonly InsightMetric[], field: 'changeDaily' | 'changeWeekly'): string | null {
  let now = 0;
  let before = 0;
  for (const metric of metrics) {
    const change = readPercent(metric[field]);
    // One unknown change makes the whole unknown.
    if (typeof metric.value !== 'number' || change === null || change <= -1) return null;
    now += metric.value;
    before += metric.value / (1 + change);
  }
  if (before === 0) return null;
  const percent = (now / before - 1) * 100;
  return `${percent < 0 ? '-' : '+'}${Math.abs(percent).toFixed(2)}%`;
}

/** Every source's records added up. The server only counts them one by one. */
export function totalRecords(insights: Insights): InsightMetric | null {
  const counts = INSIGHT_SECTIONS.flatMap(({ group }) => insights[group].document_count ?? []).filter(
    ({ value }) => typeof value === 'number',
  );
  if (counts.length === 0) return null;
  return {
    value: counts.reduce((sum, { value }) => sum + Number(value), 0),
    changeDaily: changeOfAll(counts, 'changeDaily'),
    changeWeekly: changeOfAll(counts, 'changeWeekly'),
  };
}
