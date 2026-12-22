import { ActivityIndicator, Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Markdown } from '@/components/ui/markdown';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { AiSummaryState } from '@/hooks/use-ai-summary';

export type AiSummaryCardProps = {
  state: AiSummaryState;
  onRetry: () => void;
  onCopy: (value: string, what: string) => void;
};

/**
 * The web's "AI Report" panel, under the actions. The summary is written from scraped text, so a link
 * in it is only ever copied, never opened.
 */
export function AiSummaryCard({ state, onRetry, onCopy }: AiSummaryCardProps) {
  const spinner = useCSSVariable('--color-content-muted');
  if (state.status === 'idle') return null;
  return (
    <Appear accessibilityLiveRegion="polite" className="gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-center gap-2">
        <Icon icon={ICONS.ai} size={18} tone="muted" />
        <Text accessibilityRole="header" className="flex-1 text-[15px] font-semibold text-content">
          AI summary
        </Text>
        {state.status === 'done' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy the summary"
            hitSlop={14}
            onPress={() => onCopy(state.text, 'Summary')}
            className="active:opacity-60">
            <Icon icon={ICONS.copy} size={16} tone="muted" />
          </Pressable>
        ) : null}
      </View>
      {state.status === 'loading' ? (
        <View className="flex-row items-center gap-2.5">
          <ActivityIndicator size="small" color={typeof spinner === 'string' ? spinner : undefined} />
          <Text className="flex-1 text-sm leading-5 text-content-muted">{state.step || 'Summarizing the report'}</Text>
        </View>
      ) : null}
      {state.status === 'done' ? (
        <Appear className="gap-3">
          <Markdown
            source={state.text}
            onLink={(url) => onCopy(url, 'Link')}
            onCopyCode={(code) => onCopy(code, 'Code')}
          />
          <Text className="text-xs text-content-muted">Written by AI. Check it against the report.</Text>
        </Appear>
      ) : null}
      {state.status === 'failed' ? (
        <View className="items-start gap-3">
          <Text className="text-sm leading-5 text-content-muted">{state.message}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            className="h-10 justify-center rounded-xl border border-border bg-surface px-4 active:bg-surface-muted">
            <Text className="text-[13px] font-medium text-content">Try again</Text>
          </Pressable>
        </View>
      ) : null}
    </Appear>
  );
}
