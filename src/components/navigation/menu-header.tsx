import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';
import { useAccessPreview } from '@/lib/access-preview';
import type { AppIcon } from '@/types/ui';

type HeaderProps = {
  title: string;
  /** The round button before the title. */
  button: { icon: AppIcon; label: string; hint?: string; onPress: () => void };
  /** Icon buttons at the end, such as Share. */
  actions?: ReactNode;
};

function Header({ title, button, actions }: HeaderProps) {
  useLowerCurtain();
  // Development builds only: a reminder that the menus and locks are another user type's.
  const preview = useAccessPreview();
  return (
    <View className="flex-row items-center gap-2 px-3 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={button.label}
        accessibilityHint={button.hint}
        hitSlop={8}
        onPress={button.onPress}
        className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
        <Icon icon={button.icon} size={22} />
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
      {actions}
    </View>
  );
}

/** Home's header: the menu button and the screen's name. */
export function MenuHeader({ title, onMenu }: { title: string; onMenu: () => void }) {
  return (
    <Header
      title={title}
      button={{ icon: ICONS.menu, label: 'Menu', hint: 'Open a module', onPress: onMenu }}
    />
  );
}

/** A module's header: a back button to Home, where the menu is, and the module's name. */
export function ModuleHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <Header
      title={title}
      actions={actions}
      button={{
        icon: ICONS.back,
        label: 'Back',
        onPress: () => (router.canGoBack() ? router.back() : router.replace('/home')),
      }}
    />
  );
}
