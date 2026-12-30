import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { LiveState } from '@/hooks/use-live-tracking';
import type { LiveKind } from '@/utils/live-tracking';

const KINDS = [
  { kind: 'planes', icon: ICONS.plane, one: 'plane', label: 'Live planes' },
  { kind: 'ships', icon: ICONS.ship, one: 'ship', label: 'Live ships' },
] as const;

export type LiveShown = Readonly<Record<LiveKind, boolean>>;

/** A round button each for planes and ships, over the map. */
export function LiveButtons({ shown, onToggle }: { shown: LiveShown; onToggle: (kind: LiveKind) => void }) {
  return (
    <View className="gap-2.5">
      {KINDS.map(({ kind, icon, label }) => (
        <Pressable
          key={kind}
          accessibilityRole="switch"
          accessibilityLabel={label}
          accessibilityState={{ checked: shown[kind] }}
          onPress={() => onToggle(kind)}
          className={`size-12 items-center justify-center rounded-full border active:opacity-70 ${shown[kind] ? 'border-primary bg-primary' : 'border-border bg-surface'}`}>
          <Icon icon={icon} size={22} tone={shown[kind] ? 'onPrimary' : 'default'} />
        </Pressable>
      ))}
    </View>
  );
}

function statusText(one: string, status: LiveState['status'], count: number): string {
  const many = `${count.toLocaleString('en-US')} ${count === 1 ? one : `${one}s`}`;
  switch (status) {
    case 'loading':
      return `Looking for ${one}s`;
    case 'live':
      return count ? `${many} in this area` : `No ${one}s reported here`;
    case 'stale':
      return count ? `${many}, last known positions` : `No ${one}s reported here`;
    case 'error':
      return `Can’t reach the ${one} feed, trying again`;
    case 'denied':
      return `Your account can’t see live ${one}s`;
  }
}

type LiveStatusProps = {
  shown: LiveShown;
  status: Readonly<Record<LiveKind, LiveState['status']>>;
  /** How many the map shows. */
  counts: Readonly<Record<LiveKind, number>>;
};

/** How each switched-on feed is doing. */
export function LiveStatus({ shown, status, counts }: LiveStatusProps) {
  const on = KINDS.filter(({ kind }) => shown[kind]);
  if (!on.length) return null;
  return (
    <View className="max-w-72 gap-1 rounded-2xl border border-border bg-surface px-3.5 py-2">
      {on.map(({ kind, icon, one }) => (
        <View key={kind} className="flex-row items-center gap-2.5">
          <Icon icon={icon} size={16} tone="muted" />
          <Text className="shrink text-sm text-content">{statusText(one, status[kind], counts[kind])}</Text>
        </View>
      ))}
    </View>
  );
}
