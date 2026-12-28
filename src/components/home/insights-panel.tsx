import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Change, Changes, MAX_SCALE } from '@/components/home/change';
import { CountriesCard } from '@/components/home/countries-card';
import { CARD, COLUMN, COVERAGE, factColumn, Group, RECENT, TOTAL_FACTS } from '@/components/home/insights-layout';
import { InsightsSkeleton } from '@/components/home/insights-skeleton';
import { SourceDetails } from '@/components/home/source-details';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Chevron } from '@/components/ui/chevron';
import { Fold } from '@/components/ui/fold';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { INSIGHT_SECTIONS, type InsightSection } from '@/constants/insights';
import type { InsightsState } from '@/hooks/use-insights';
import type { HomeInsights, Insights } from '@/types/insights';
import { formatValue, totalRecords } from '@/utils/insights';

function TotalCard({ insights }: { insights: Insights }) {
  const total = totalRecords(insights);
  if (!total) return null;
  const facts = TOTAL_FACTS.filter(({ key }) => insights.general[key]);
  return (
    <View className={CARD}>
      <Text className="text-sm text-content-muted">Total records</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit className="text-4xl font-bold text-content">
        {formatValue(total.value)}
      </Text>
      <Changes metric={total} />
      {facts.length > 0 ? (
        <View className="mt-5 flex-row gap-2 border-t border-border pt-4">
          {facts.map(({ key, label }) => (
            <View key={key} accessible className={factColumn(key)}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                className="text-base font-semibold text-content">
                {formatValue(insights.general[key]?.value ?? '')}
              </Text>
              <Text numberOfLines={1} className="text-[13px] text-content-muted">
                {label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A source, its figures folded under it. They are built with the card, so a tap only slides them open:
 * a sheet took the phone up to a second to put up. The row has no pressed look on purpose.
 */
function SourceRow({ section, metrics, first }: { section: InsightSection; metrics: Insights[InsightSection['group']]; first: boolean }) {
  const [open, setOpen] = useState(false);
  const count = formatValue(metrics.document_count?.value ?? '');
  return (
    <View className={first ? '' : 'border-t border-border'}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${section.title}, ${count} records`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}>
        <View className="min-h-[53px] flex-row items-center gap-2">
          <Text className="flex-1 text-base text-content">{section.title}</Text>
          <Text className="text-base font-semibold text-content">{count}</Text>
          <Chevron open={open} />
        </View>
      </Pressable>
      <Fold open={open}>
        <SourceDetails section={section} metrics={metrics} />
      </Fold>
    </View>
  );
}

function SourcesCard({ insights }: { insights: Insights }) {
  const sources = INSIGHT_SECTIONS.filter(({ group }) => insights[group].document_count);
  if (sources.length === 0) return null;
  return (
    <Group title="Sources">
      <View className="rounded-2xl bg-surface px-4">
        {sources.map((section, index) => (
          <SourceRow key={section.group} section={section} metrics={insights[section.group]} first={index === 0} />
        ))}
      </View>
    </Group>
  );
}

function RecentCards({ insights }: { insights: Insights }) {
  const recent = RECENT.filter(({ key }) => insights.general[key]);
  if (recent.length === 0) return null;
  return (
    <Group title="Recently updated">
      <View className="flex-row gap-3">
        {recent.map(({ key, label }) => {
          const metric = insights.general[key];
          return metric ? (
            <View key={key} accessible className={`flex-1 gap-1 ${CARD}`}>
              <Text className="text-[13px] text-content-muted">{label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit className="text-2xl font-bold text-content">
                {formatValue(metric.value)}
              </Text>
              <Changes stacked metric={metric} />
            </View>
          ) : null;
        })}
      </View>
    </Group>
  );
}

function CoverageCard({ insights }: { insights: Insights }) {
  const rows = COVERAGE.filter(({ key }) => insights.general[key]);
  if (rows.length === 0) return null;
  return (
    <Group title="Coverage">
      <View className="rounded-2xl bg-surface px-4 pb-1.5 pt-3">
        <View className="flex-row justify-end pb-1.5">
          {['Day', 'Week'].map((label) => (
            <Text key={label} maxFontSizeMultiplier={MAX_SCALE} className={`text-[13px] text-content-muted ${COLUMN}`}>
              {label}
            </Text>
          ))}
        </View>
        {rows.map(({ key, label, icon }) => {
          const metric = insights.general[key];
          return metric ? (
            <View key={key} accessible className="min-h-[61px] flex-row items-center border-t border-border py-2">
              <Icon icon={icon} size={20} tone="muted" />
              <View className="ml-3 flex-1">
                <Text className="text-sm text-content-muted">{label}</Text>
                <Text className="text-base font-semibold text-content">{formatValue(metric.value)}</Text>
              </View>
              <Change value={metric.changeDaily} className={COLUMN} />
              <Change value={metric.changeWeekly} className={COLUMN} />
            </View>
          ) : null;
        })}
      </View>
    </Group>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Appear className={`gap-4 ${CARD}`}>
      <View className="gap-1">
        <Text className="text-base font-semibold text-content">{title}</Text>
        <Text className="text-sm leading-5 text-content-muted">{text}</Text>
      </View>
      {children}
    </Appear>
  );
}

function Figures({ insights }: { insights: HomeInsights }) {
  const { metrics, layers, days } = insights;
  const hasCountries = Boolean(metrics.general.countries_tagged) || layers.length > 0;

  return (
    // No fade: the skeleton has the same labels in the same places, so only its bars turn into figures.
    <View className="gap-7">
      <TotalCard insights={metrics} />
      {hasCountries ? (
        <Group title="Countries">
          <CountriesCard total={metrics.general.countries_tagged} layers={layers} days={days} />
        </Group>
      ) : null}
      <SourcesCard insights={metrics} />
      <RecentCards insights={metrics} />
      <CoverageCard insights={metrics} />
    </View>
  );
}

/** What Home shows, from the Figma design: how much is indexed, from which countries and sources, and how it changed. */
export function InsightsPanel({ state, onRetry }: { state: InsightsState; onRetry: () => void }) {
  if (state.status === 'loading') return <InsightsSkeleton />;
  if (state.status === 'error') {
    return (
      <Message title="Insights didn’t load" text={state.message}>
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </Message>
    );
  }
  const { metrics, layers } = state.insights;
  if (layers.length === 0 && INSIGHT_SECTIONS.every(({ group }) => Object.keys(metrics[group]).length === 0)) {
    return <Message title="No insights yet" text="The server has no figures to show. You can still search." />;
  }
  return <Figures insights={state.insights} />;
}
