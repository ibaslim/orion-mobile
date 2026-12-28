import { router } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { GlobeCoin } from '@/components/auth/globe-coin';
import { Text } from '@/components/ui/text';
import type { ServerStatus } from '@/hooks/use-server';
import { toast } from '@/services/toast';

const LOOKS: Record<ServerStatus, { label: string; pill: string; text: string }> = {
  checking: { label: 'Connecting', pill: 'border-border', text: 'text-content-muted' },
  online: { label: 'Connected', pill: 'border-success-surface bg-success-surface', text: 'text-success' },
  offline: { label: 'Offline', pill: 'border-border', text: 'text-danger' },
};

/** In the corner of sign-in: whether the server in use answers. The globe turns green and blinks once it has. */
export function ServerPill({ status }: { status: ServerStatus }) {
  const look = LOOKS[status];
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`h-9 flex-row items-center gap-2 rounded-full border pl-1 pr-3.5 ${look.pill}`}>
      <GlobeCoin connected={status === 'online'} />
      <Text className={`text-sm font-semibold ${look.text}`}>{look.label}</Text>
    </View>
  );
}

/** The address signed in at, always shown: it is where the password goes. */
export function ServerAddress({ url, disabled }: { url: string; disabled?: boolean }) {
  return (
    <View className="flex-row items-center gap-3">
      <Text
        accessibilityRole="link"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        onPress={() => void Linking.openURL(url).catch(() => toast.failure('That link can’t be opened.'))}
        className="shrink text-sm font-medium text-sky-700 underline dark:text-sky-400">
        {url}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change address"
        disabled={disabled}
        hitSlop={14}
        onPress={() => router.push('/company-domain')}
        className="active:opacity-60">
        <Text className="text-sm font-semibold text-content-muted">Change</Text>
      </Pressable>
    </View>
  );
}
