import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Pulse } from '@/components/ui/pulse';
import { Text } from '@/components/ui/text';
import { INSIGHT_SECTIONS, type InsightSection } from '@/constants/insights';
import type { InsightsState } from '@/hooks/use-insights';
import type { InsightMetric, Insights } from '@/types/insights';

/** The change columns, the same width in every row and section so the figures line up down the page. */
const CHANGE_COLUMN = 'w-[52px] text-right text-xs text-content-muted';
/** Large system text still grows, but not so far that the number columns run into each other. */
const MAX_SCALE = 1.2;

const formatValue = (value: string | number) =>
  typeof value === 'number' ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : value;

/** A true minus is as wide as the plus, so signs line up. */
const formatChange = (change: string | null) => change?.replace(/^-/, '−') ?? '–';

const spokenChange = (metric: InsightMetric) =>
  [
    metric.changeDaily ? `${metric.changeDaily} in a day` : '',
    metric.changeWeekly ? `${metric.changeWeekly} in a week` : '',
  ]
    .filter(Boolean)
    .join(', ');

function Changes({ metric }: { metric: InsightMetric }) {
  return (
    <>
      <Text maxFontSizeMultiplier={MAX_SCALE} className={CHANGE_COLUMN}>
        {formatChange(metric.changeDaily)}
      </Text>
      <Text maxFontSizeMultiplier={MAX_SCALE} className={CHANGE_COLUMN}>
        {formatChange(metric.changeWeekly)}
      </Text>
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
        <Changes metric={metric} />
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

function Section({ section, metrics }: { section: InsightSection; metrics: Insights[InsightSection['group']] }) {
  const { title, coverage, counts, facts } = section;
  if (Object.keys(metrics).length === 0) return null;

  const documents = metrics.document_count;
  const total = typeof documents?.value === 'number' ? documents.value : 0;
  const shareOf = (value: string | number) =>
    total > 0 && typeof value === 'number' ? Math.min(Math.max(value / total, 0), 1) : undefined;
  const hasFacts = facts.some((fact) => metrics[fact.key]);

  return (
    <View>
      <View className="flex-row items-end gap-1 pb-1">
        <Text accessibilityRole="header" className="flex-1 text-base font-semibold text-content">
          {title}
        </Text>
        <Text maxFontSizeMultiplier={MAX_SCALE} className={CHANGE_COLUMN}>
          Day
        </Text>
        <Text maxFontSizeMultiplier={MAX_SCALE} className={CHANGE_COLUMN}>
          Week
        </Text>
      </View>

      {documents ? (
        <View
          accessible
          accessibilityLabel={[`${formatValue(documents.value)} documents`, spokenChange(documents)].filter(Boolean).join(', ')}
          className="flex-row items-center gap-1 pb-4">
          <View className="flex-1">
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              className="text-[28px] font-semibold leading-9 text-content">
              {formatValue(documents.value)}
            </Text>
            <Text className="text-xs text-content-muted">Documents</Text>
          </View>
          <Changes metric={documents} />
        </View>
      ) : null}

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

function Placeholder() {
  return (
    <Pulse accessible accessibilityLabel="Loading insights" className="gap-4">
      <View className="h-4 w-24 rounded bg-surface-muted" />
      <View className="h-8 w-44 rounded bg-surface-muted" />
      {[0, 1, 2, 3, 4].map((row) => (
        <View key={row} className="gap-3 border-t border-border pt-3">
          <View className="flex-row justify-between">
            <View className="h-4 w-32 rounded bg-surface-muted" />
            <View className="h-4 w-36 rounded bg-surface-muted" />
          </View>
          <View className="h-1.5 rounded-full bg-surface-muted" />
        </View>
      ))}
    </Pulse>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Appear className="gap-4 rounded-2xl border border-border bg-surface p-5">
      <View className="gap-1">
        <Text className="text-base font-semibold text-content">{title}</Text>
        <Text className="text-sm leading-5 text-content-muted">{text}</Text>
      </View>
      {children}
    </Appear>
  );
}

/**
 * What Home shows until a search runs: what the indexes hold and how they changed. One plain table
 * per index rather than a card per figure. Changes keep a neutral colour on purpose: more leaks is
 * neither good nor bad news.
 */
export function InsightsPanel({ state, onRetry }: { state: InsightsState; onRetry: () => void }) {
  if (state.status === 'loading') return <Placeholder />;
  if (state.status === 'error') {
    return (
      <Message title="Insights didn’t load" text={state.message}>
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </Message>
    );
  }
  if (INSIGHT_SECTIONS.every(({ group }) => Object.keys(state.insights[group]).length === 0)) {
    return <Message title="No insights yet" text="The server has no figures to show. You can still search." />;
  }
  return (
    <Appear className="gap-8">
      {INSIGHT_SECTIONS.map((section) => (
        <Section key={section.group} section={section} metrics={state.insights[section.group]} />
      ))}
    </Appear>
  );
}
