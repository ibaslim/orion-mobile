import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FieldIcon } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { DEEP_SEARCH_PLACEHOLDER } from '@/constants/modules';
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
/** Development builds only: a reminder that the menus and locks are another user type's. */
function PreviewBadge() {
  const preview = useAccessPreview();
  if (!__DEV__ || !preview) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Previewing access as ${preview.label}`}
      onPress={() => router.push('/preferences/access-preview')}
      className="max-w-28 flex-row items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 active:opacity-60">
      <Icon icon={ICONS.eye} size={12} tone="muted" />
      <Text numberOfLines={1} className="shrink text-xs text-content-muted">
        {preview.label}
      </Text>
    </Pressable>
  );
}

function Header({ title, button }: HeaderProps) {
  useLowerCurtain();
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
      <PreviewBadge />
    </View>
  );
}

/** Home's header, as the search tabs': the menu and a search field, which opens the Search tab ready to type. */
export function HomeHeader({ onMenu }: { onMenu: () => void }) {
  useLowerCurtain();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-border bg-surface">
      <View className="flex-row items-center gap-1.5 py-2 pl-1.5 pr-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menu"
          accessibilityHint="Open a module"
          onPress={onMenu}
          className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
          <Icon icon={ICONS.menu} size={20} />
        </Pressable>
        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search"
          accessibilityHint="Opens the Search tab"
          onPress={() => router.navigate({ pathname: '/search', params: { focus: '1' } })}
          className="min-h-11 flex-1 flex-row items-center gap-2.5 rounded-xl bg-page px-3.5 active:opacity-70">
          <FieldIcon icon={ICONS.search} focused={false} />
          <Text numberOfLines={1} className="flex-1 text-base text-content-muted">
            {DEEP_SEARCH_PLACEHOLDER}
          </Text>
        </Pressable>
        <PreviewBadge />
      </View>
    </View>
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
