import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { TableRow } from '@/components/entity/entity-card';
import { copy } from '@/components/report/report-parts';
import { Icon, type IconTone } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { AppIcon } from '@/types/ui';
import type { CheckStatus, RecordCheck } from '@/utils/dkim';

export function Card({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-2xl bg-surface">{children}</View>;
}

type ValueRowProps = {
  label: string;
  value: string;
  first: boolean;
  /** The value's colour, when it isn't the text's. */
  className?: string;
};

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <View className="gap-0.5 px-1 pt-2.5">
      <Text accessibilityRole="header" className="text-base font-semibold text-content">
        {title}
      </Text>
      {hint ? <Text className="text-[13px] leading-[18px] text-content-muted">{hint}</Text> : null}
    </View>
  );
}

/** A label and its value, as in the Figma design's cards. Goes in a box with 16 at the sides. */
export function ValueRow({ label, value, first, className = 'text-content' }: ValueRowProps) {
  return (
    <TableRow label={label} first={first}>
      <Text selectable className={`flex-1 text-right text-sm font-semibold ${className}`}>
        {value}
      </Text>
    </TableRow>
  );
}

export type BadgeTone = 'good' | 'warning' | 'bad' | 'none';

const BADGES: Record<BadgeTone, string> = {
  good: 'bg-success-surface text-success',
  warning: 'bg-surface-muted text-fall',
  bad: 'bg-surface-muted text-danger',
  none: 'bg-surface-muted text-content-muted',
};

export function Badge({ label, tone }: { label: string; tone: BadgeTone }) {
  const [surface, text] = BADGES[tone].split(' ');
  return (
    <View className={`rounded-full px-2.5 py-1 ${surface}`}>
      <Text className={`text-xs font-semibold ${text}`}>{label}</Text>
    </View>
  );
}

const CHECK_ICONS: Record<CheckStatus, { icon: AppIcon; tone: IconTone; read: string }> = {
  ok: { icon: ICONS.check, tone: 'success', read: 'Passed' },
  warning: { icon: ICONS.error, tone: 'warning', read: 'Warning' },
  error: { icon: ICONS.clear, tone: 'danger', read: 'Failed' },
};

/** What the server checked, one line each. */
export function CheckList({ checks }: { checks: RecordCheck[] }) {
  return (
    <View className="gap-2.5 px-4 py-3.5">
      {checks.map(({ status, text }) => {
        const { icon, tone, read } = CHECK_ICONS[status];
        return (
          <View key={text} accessible accessibilityLabel={`${read}: ${text}`} className="flex-row gap-2.5">
            <View className="pt-px">
              <Icon icon={icon} size={18} tone={tone} />
            </View>
            <Text className="flex-1 text-sm leading-5 text-content">{text}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** A DNS record as published, copied whole with a tap. */
export function RecordRow({ label, value }: { label: string; value: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint="Copies the record"
      onPress={() => void copy(value, label)}
      className="gap-1.5 border-t border-border px-4 py-3 active:bg-surface-muted">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="text-[13px] text-content-muted">{label}</Text>
        <Icon icon={ICONS.copy} size={16} tone="muted" />
      </View>
      <Text className="font-mono text-xs leading-5 text-content">{value}</Text>
    </Pressable>
  );
}
