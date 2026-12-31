import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';

/** A group of controls under its name, in a bottom sheet. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text className="text-sm font-medium text-content-muted">{title}</Text>
      {children}
    </View>
  );
}

/** One choice out of a few, as a wrapping row of chips. The filters' side sheet has rows instead (`filter-cards.tsx`). */
export function Choices<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`rounded-full border px-3.5 py-2 ${selected ? 'border-primary bg-primary' : 'border-border bg-surface active:bg-surface-muted'}`}>
            <Text className={`text-sm font-medium ${selected ? 'text-on-primary' : 'text-content'}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
