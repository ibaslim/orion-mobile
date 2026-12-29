import { View } from 'react-native';

import { Change, MAX_SCALE } from '@/components/home/change';
import { Text } from '@/components/ui/text';
import type { InsightSection } from '@/constants/insights';
import type { InsightMetric, Insights } from '@/types/insights';
import { formatValue } from '@/utils/insights';

/** The change columns, the same width in every row so the figures line up. */
const CHANGE_COLUMN = 'w-[62px] text-right';

const spokenChange = (metric: InsightMetric) =>
  [
    metric.changeDaily ? `${metric.changeDaily} in a day` : '',
    metric.changeWeekly ? `${metric.changeWeekly} in a week` : '',
  ]
    .filter(Boolean)
    .join(', ');

function ChangeColumns({ metric }: { metric: InsightMetric }) {
  return (
    <>
      <Change value={metric.changeDaily} className={CHANGE_COLUMN} />
      <Change value={metric.changeWeekly} className={CHANGE_COLUMN} />
    </>
  );
}

/** A count with its changes. With `share` (0 to 1) it also shows how much of the index it covers. */
function CountRow({ label, metric, share }: { label: string; metric: InsightMetric; share?: number }) {
  const percent = share === undefined ? '' : `${(share * 100).toFixed(1)}% of documents`;
  return (
    <View
      accessible
      accessibilityLabel={[label, formatValue(metric.value), percent, spokenChange(metric)].filter(Boolean).join(', ')}
      className="gap-2 border-t border-border py-3">
      <View className="flex-row items-center gap-1">
        <View className="flex-1 gap-0.5">
          <Text className="text-sm text-content">{label}</Text>
          {percent ? <Text className="text-xs text-content-muted">{percent}</Text> : null}
        </View>
        <Text maxFontSizeMultiplier={MAX_SCALE} className="text-sm font-medium text-content">
          {formatValue(metric.value)}
        </Text>
        <ChangeColumns metric={metric} />
      </View>
      {share === undefined ? null : (
        <View className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
          <View className="h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
        </View>
      )}
    </View>
  );
}

function Fact({ label, metric }: { label: string; metric: InsightMetric }) {
  return (
    <View accessible accessibilityLabel={`${label}, ${formatValue(metric.value)}`} className="w-1/2 gap-0.5 pr-3">
      <Text className="text-xs text-content-muted">{label}</Text>
      <Text className="text-sm font-medium text-content">{formatValue(metric.value)}</Text>
    </View>
  );
}

/** Every figure the server has for one source, with its changes, shown under it on Home. */
export function SourceDetails({ section, metrics }: { section: InsightSection; metrics: Insights[InsightSection['group']] }) {
  const { coverage, counts, facts } = section;
  if (Object.keys(metrics).length === 0) return null;

  const documents = metrics.document_count;
  const total = typeof documents?.value === 'number' ? documents.value : 0;
  const shareOf = (value: string | number) =>
    total > 0 && typeof value === 'number' ? Math.min(Math.max(value / total, 0), 1) : undefined;
  const hasFacts = facts.some((fact) => metrics[fact.key]);

  return (
    <View className="pb-4">
      <View className="flex-row justify-end gap-1 pb-1.5">
        {['Day', 'Week'].map((label) => (
          <Text
            key={label}
            maxFontSizeMultiplier={MAX_SCALE}
            className={`text-[13px] text-content-muted ${CHANGE_COLUMN}`}>
            {label}
          </Text>
        ))}
      </View>

      {documents ? <CountRow label="All documents" metric={documents} /> : null}
      {coverage.map(({ key, label }) => {
        const metric = metrics[key];
        return metric ? <CountRow key={key} label={label} metric={metric} share={shareOf(metric.value)} /> : null;
      })}
      {counts.map(({ key, label }) => {
        const metric = metrics[key];
        return metric ? <CountRow key={key} label={label} metric={metric} /> : null;
      })}

      {hasFacts ? (
        <View className="flex-row flex-wrap gap-y-3 border-t border-border pt-3">
          {facts.map(({ key, label }) => {
            const metric = metrics[key];
            return metric ? <Fact key={key} label={label} metric={metric} /> : null;
          })}
        </View>
      ) : null}
    </View>
  );
}

