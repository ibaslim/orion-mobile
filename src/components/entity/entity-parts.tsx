import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { EntityFact } from '@/utils/entity';

/** What Entity Lookup's detail pages are built from: the Wanted List's records and the Crypto Scanner's results. */

/** Text that opens something. */
export const LINK = 'text-sky-700 dark:text-sky-400';

export function Card({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-2xl bg-surface px-4">{children}</View>;
}

/** A heading between cards. */
export function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="px-1 pt-3 text-base font-semibold text-content">
      {children}
    </Text>
  );
}

/** Labels and their values, one row each, inside a `Card`. */
export function FactRows({ facts }: { facts: EntityFact[] }) {
  return facts.map(({ label, value }, index) => (
    <View
      key={label}
      className={`min-h-12 flex-row items-center gap-4 py-3 ${index ? 'border-t border-border' : ''}`}>
      <Text className="text-sm text-content-muted">{label}</Text>
      <Text selectable className="flex-1 text-right text-sm font-semibold text-content">
        {value}
      </Text>
    </View>
  ));
}
