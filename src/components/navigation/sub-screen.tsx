import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormScrollView } from '@/components/ui/form-scroll-view';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';

/** The back chevron and title. On its own for a screen that scrolls its own list. */
export function SubScreenHeader({ title }: { title: string }) {
  // The app can open straight on one of these, from a link.
  useLowerCurtain();
  return (
    <View className="flex-row items-center gap-2 px-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        onPress={() => router.back()}
        className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
        <Icon icon={ICONS.back} size={22} />
      </Pressable>
      <Text accessibilityRole="header" className="text-lg font-semibold text-content">
        {title}
      </Text>
    </View>
  );
}

/**
 * A screen opened from a tab, with a back chevron and a title. The tab bar is hidden while it is open,
 * so the back chevron is the way out.
 *
 * The top inset is plain padding, not `SafeAreaView`: on Android a `SafeAreaView` here came out the
 * header's height (56dp) taller than the window, so the last 56dp of every screen hung below the
 * screen. The app draws under Android's navigation buttons, so the content ends with a spacer the
 * buttons' height (`insets.bottom`) plus a margin: the last row scrolls clear of them.
 */
export function SubScreen({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-slate-50 dark:bg-slate-950">
      <SubScreenHeader title={title} />
      {/* Keeps a focused field above the keyboard: several of these screens are forms. */}
      <FormScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 20 }}>
        {children}
        <View accessible={false} style={{ height: insets.bottom + 12 }} />
      </FormScrollView>
    </View>
  );
}
