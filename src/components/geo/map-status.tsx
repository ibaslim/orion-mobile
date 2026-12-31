import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useFacilitiesProgress } from '@/hooks/use-facilities';
import { getErrorMessage, isApiError } from '@/services/api';
import { loadFacilities } from '@/services/facilities';
import { retryThreatIntel, type ThreatState } from '@/services/threat-intel';
import { formatCount } from '@/utils/numbers';

/** Why parts of the map are blank, over the map. */
export function OfflineLabel() {
  return (
    <Appear
      from={-4}
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-3.5 py-2">
      <Icon icon={ICONS.offline} size={16} tone="danger" />
      <Text className="text-sm text-content">No connection</Text>
    </Appear>
  );
}

function Label({ alert = false, children }: { alert?: boolean; children: ReactNode }) {
  return (
    <View
      accessibilityLiveRegion={alert ? 'polite' : 'none'}
      className="max-w-72 flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-3.5 py-2">
      {children}
    </View>
  );
}

function Loading({ text }: { text: string }) {
  const spinner = useCSSVariable('--color-content-muted');
  return (
    <Label>
      <ActivityIndicator size="small" color={typeof spinner === 'string' ? spinner : undefined} />
      <Text className="text-sm text-content">{text}</Text>
    </Label>
  );
}

/** `reached` is what did load, `nothing` what to say when that is nothing and only the connection failed. */
function Failed({ error, reached, nothing, onRetry }: { error: unknown; reached: string; nothing: string; onRetry: () => void }) {
  // The label above says when there is no connection, and this stays after it is back.
  const problem = isApiError(error) && error.kind === 'network' ? reached || nothing : `${reached} ${getErrorMessage(error)}`.trim();
  return (
    <Label alert>
      <Text className="shrink text-sm text-content">{problem}</Text>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={onRetry} className="active:opacity-60">
        <Text className="text-sm font-bold text-primary">Try again</Text>
      </Pressable>
    </Label>
  );
}

/** How far the facilities' download is, over the map. Nothing once it is done. */
export function FacilitiesStatus() {
  const { status, total, error } = useFacilitiesProgress();
  if (status === 'loading') return <Loading text={total ? `Loading facilities: ${formatCount(total)}` : 'Loading facilities'} />;
  if (status !== 'error') return null;
  return (
    <Failed
      error={error}
      reached={total ? `Stopped at ${formatCount(total)} facilities.` : ''}
      nothing="Facilities didn’t load."
      onRetry={() => void loadFacilities()}
    />
  );
}

/** The same for threat intel, while any of it is to be shown. It also says when none of it could be placed. */
export function ThreatStatus({ state: { status, placed, counts, categories, error } }: { state: ThreatState }) {
  if (!categories.size) return null;
  if (status === 'loading') {
    return <Loading text={placed.length ? `Loading threat intel: ${formatCount(placed.length)} placed` : 'Loading threat intel'} />;
  }
  if (status === 'error') {
    return (
      <Failed
        error={error}
        reached={placed.length ? 'Some threat intel didn’t load.' : ''}
        nothing="Threat intel didn’t load."
        onRetry={retryThreatIntel}
      />
    );
  }
  if (status !== 'done' || [...categories].some((category) => counts[category])) return null;
  return (
    <Label>
      <Text className="shrink text-sm text-content">No threat intel to place on the map for this choice</Text>
    </Label>
  );
}
