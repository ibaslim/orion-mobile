import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { HomeDrawer } from '@/components/navigation/home-drawer';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useAccessPreview } from '@/lib/access-preview';
import { setPendingSearchMode } from '@/lib/pending-search-mode';

/** The menu button and the screen's name, on Home and the modules. */
export function MenuHeader({ title, onMenu }: { title: string; onMenu: () => void }) {
  // Development builds only: a reminder that the menus and locks are another user type's.
  const preview = useAccessPreview();
  return (
    <View className="flex-row items-center gap-2 px-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Menu"
        accessibilityHint="Choose the search or open a module"
        hitSlop={8}
        onPress={onMenu}
        className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
        <Icon icon={ICONS.menu} size={22} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-lg font-semibold text-content">
        {title}
      </Text>
      {__DEV__ && preview ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Previewing access as ${preview.label}`}
          onPress={() => router.push('/preferences/access-preview')}
          className="max-w-40 flex-row items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 active:opacity-60">
          <Icon icon={ICONS.eye} size={12} tone="muted" />
          <Text numberOfLines={1} className="text-xs text-content-muted">
            {preview.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * A module's header with the same menu as Home. Picking a search there goes back to Home in that mode.
 * No drag from the left edge here: that is the phone's own swipe back to Home.
 */
export function ModuleHeader({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MenuHeader title={title} onMenu={() => setOpen(true)} />
      <HomeDrawer
        visible={open}
        onClose={() => setOpen(false)}
        onSelectMode={(mode) => {
          setPendingSearchMode(mode);
          router.dismissTo('/home');
        }}
      />
    </>
  );
}
