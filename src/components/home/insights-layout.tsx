import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

/** What Home's figures and their loading skeleton share, so nothing moves when the figures arrive. */

export const CARD = 'rounded-2xl bg-surface p-4';

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2.5">
      <Text accessibilityRole="header" className="text-base font-semibold text-content">
        {title}
      </Text>
      {children}
    </View>
  );
}

export const TOTAL_FACTS = [
  { key: 'most_recent', label: 'Latest' },
  { key: 'oldest_update', label: 'Oldest' },
  { key: 'average_score', label: 'Avg. score' },
  { key: 'common_types', label: 'Top type' },
] as const;

/** The type is a word ("Marketplaces"), so its column is the widest. */
export const factColumn = (key: string) => (key === 'common_types' ? 'flex-[1.4]' : 'flex-1');

/** The server counts five and nine days back, not ten. */
export const RECENT = [
  { key: 'updated_5_days_ago', label: 'Last 5 days' },
  { key: 'updated_9_days_ago', label: 'Last 9 days' },
] as const;

export const COVERAGE = [
  { key: 'archive_document_count', label: 'With a domain', icon: ICONS.domain },
  { key: 'languages_tagged', label: 'With a language', icon: ICONS.language },
  { key: 'organizations_tagged', label: 'With an organization', icon: ICONS.company },
] as const;

/** Coverage's Day and Week columns. */
export const COLUMN = 'w-[62px] text-right';
