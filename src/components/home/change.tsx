import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { InsightMetric } from '@/types/insights';

/** Large system text still grows, but not so far that columns of numbers run into each other. */
export const MAX_SCALE = 1.2;

/** "+0.12%" in the rise or fall colour. A true minus is as wide as the plus, so signs line up. */
export function Change({ value, className = '' }: { value: string | null; className?: string }) {
  const amount = value ? parseFloat(value) : 0;
  const tone = amount > 0 ? 'text-rise' : amount < 0 ? 'text-fall' : 'text-content-muted';
  return (
    <Text maxFontSizeMultiplier={MAX_SCALE} className={`text-[13px] font-semibold ${tone} ${className}`}>
      {value?.replace(/^-/, '−') ?? '–'}
    </Text>
  );
}

/** "Day +0.12%  Week +0.84%", side by side or one under the other. Changes the server doesn't track are left out. */
export function Changes({ metric, stacked = false }: { metric: InsightMetric; stacked?: boolean }) {
  const changes = [
    { label: 'Day', value: metric.changeDaily },
    { label: 'Week', value: metric.changeWeekly },
  ].filter(({ value }) => value);
  if (changes.length === 0) return null;
  return (
    <View className={stacked ? 'gap-0.5' : 'flex-row gap-x-3.5'}>
      {changes.map(({ label, value }) => (
        <View key={label} className="flex-row items-center gap-1.5">
          <Text maxFontSizeMultiplier={MAX_SCALE} className="text-[13px] text-content-muted">
            {label}
          </Text>
          <Change value={value} />
        </View>
      ))}
    </View>
  );
}
