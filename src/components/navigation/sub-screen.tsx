import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormScrollView } from '@/components/ui/form-scroll-view';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';

/**
 * A screen opened from a tab, with a back chevron and a title. The tab bar is hidden while it is open,
 * so the back chevron is the way out.
 */
export function SubScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-slate-50 dark:bg-slate-950">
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
      {/* Keeps a focused field above the keyboard: several of these screens are forms. */}
      <FormScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 20 }}>
        {children}
      </FormScrollView>
    </SafeAreaView>
  );
}
