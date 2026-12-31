import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { copy } from '@/components/report/report-parts';
import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { Fact } from '@/utils/live-tracking';

function FactRow({ label, value }: Fact) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint="Copies it"
      onPress={() => copy(value, label)}
      className="flex-row justify-between gap-4 py-1.5 active:opacity-60">
      <Text className="text-sm text-content-muted">{label}</Text>
      <Text className="shrink text-right text-sm font-medium text-content">{value}</Text>
    </Pressable>
  );
}

type FrameProps = {
  title: string;
  subtitle: string;
  /** The marker's colour, beside the subtitle. */
  dot: ReactNode;
  /** More is on its way. */
  loading?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** The card over the map for what was tapped: its name, and a way to close it, over the details. */
export function MapCardFrame({ title, subtitle, dot, loading = false, onClose, children }: FrameProps) {
  const spinner = useCSSVariable('--color-content-muted');
  return (
    <Appear className="rounded-2xl border border-border bg-surface px-4 pb-2.5 pt-3">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1">
          <Text accessibilityRole="header" numberOfLines={2} className="text-base font-semibold text-content">
            {title}
          </Text>
          <View className="flex-row items-center gap-2">
            {dot}
            <Text numberOfLines={1} className="shrink text-sm text-content-muted">
              {subtitle}
            </Text>
          </View>
        </View>
        {loading ? (
          <View className="size-9 items-center justify-center">
            <ActivityIndicator
              size="small"
              accessibilityLabel="Loading more details"
              color={typeof spinner === 'string' ? spinner : undefined}
            />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={10}
          onPress={onClose}
          className="-mr-1.5 size-9 items-center justify-center rounded-full active:bg-surface-muted">
          <Icon icon={ICONS.close} size={20} tone="muted" />
        </Pressable>
      </View>
      {children}
    </Appear>
  );
}

type MapCardProps = Omit<FrameProps, 'children'> & { facts: readonly Fact[] };

/** What is known about the tapped marker. Tapping a value copies it, as on the report cards. */
export function MapCard({ facts, ...frame }: MapCardProps) {
  return (
    <MapCardFrame {...frame}>
      {/* Short enough to leave the map in view: a plane has more facts than fit. */}
      <ScrollView className="mt-2 max-h-48 border-t border-border" contentContainerClassName="pt-1">
        {facts.map((fact) => (
          <FactRow key={fact.label} {...fact} />
        ))}
      </ScrollView>
    </MapCardFrame>
  );
}
