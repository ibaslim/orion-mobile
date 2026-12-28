import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoWordmark } from '@/components/logo-wordmark';
import { SystemBarStrip } from '@/components/navigation/system-bar-strip';
import { Chevron } from '@/components/ui/chevron';
import { Drawer } from '@/components/ui/drawer';
import { Fold } from '@/components/ui/fold';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { MENU_CARDS, MENU_FOOTER, type MenuItem, type PlannedItem } from '@/constants/menu';
import { useAccessUser } from '@/hooks/use-access';
import type { AppIcon } from '@/types/ui';
import { moduleAccess } from '@/utils/access';

type RowProps = {
  title: string;
  icon: AppIcon;
  /** The user's licences don't include it, or the subscription isn't active. */
  locked: boolean;
  /** Left out when the row can't be opened. */
  onPress?: () => void;
};

function DrawerRow({ title, icon, locked, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={locked ? `${title}, locked` : title}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-3.5 px-4 active:bg-surface-muted">
      <Icon icon={icon} size={20} tone="muted" />
      <Text className="flex-1 text-base font-medium text-content">{title}</Text>
      {locked ? <Icon icon={ICONS.locked} size={16} tone="muted" /> : null}
    </Pressable>
  );
}

function SectionHeader({ title, open, onPress }: { title: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      className="min-h-10 flex-row items-center justify-between px-4 active:opacity-60">
      <Text className="text-[13px] font-semibold text-content-muted">{title}</Text>
      <Chevron open={open} />
    </Pressable>
  );
}

function FooterLink({ title, icon, onPress }: { title: string; icon: AppIcon; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 flex-1 items-center gap-1.5 rounded-xl py-2 active:opacity-60">
      <Icon icon={icon} size={20} tone="muted" />
      <Text className="text-center text-xs text-content-muted">{title}</Text>
    </Pressable>
  );
}

type HomeDrawerProps = { visible: boolean; onClose: () => void };

/**
 * The side menu, on Home and the search tabs, from the Figma design: cards of sections that fold, over the
 * whole screen. Every module is listed; those the user's licences don't include, or an inactive
 * subscription locks, have a lock and can't be opened. What isn't built yet opens a screen that says so.
 */
export function HomeDrawer({ visible, onClose }: HomeDrawerProps) {
  const insets = useSafeAreaInsets();
  const user = useAccessUser();
  const [folded, setFolded] = useState<readonly string[]>([]);
  const toggle = (title: string) =>
    setFolded((now) => (now.includes(title) ? now.filter((other) => other !== title) : [...now, title]));

  // What was picked runs once the menu has slid away: a screen opening at the same time would make both
  // stutter.
  const picked = useRef<(() => void) | null>(null);
  const closeThen = (action: () => void) => {
    picked.current = action;
    onClose();
  };
  const onClosed = () => {
    const action = picked.current;
    picked.current = null;
    action?.();
  };
  const openPlanned = ({ planned }: PlannedItem) =>
    closeThen(() => router.push({ pathname: '/module/planned', params: { item: planned } }));

  const renderItem = (item: MenuItem) => {
    if ('planned' in item) {
      return (
        <DrawerRow
          key={item.title}
          title={item.title}
          icon={item.icon}
          locked={false}
          onPress={() => openPlanned(item)}
        />
      );
    }
    const { title, icon, requires, href } = item;
    const locked = !moduleAccess(user, requires).allowed;
    return (
      <DrawerRow
        key={title}
        title={title}
        icon={icon}
        locked={locked}
        onPress={href && !locked ? () => closeThen(() => router.push(href)) : undefined}
      />
    );
  };

  return (
    <Drawer visible={visible} onClose={onClose} onClosed={onClosed}>
      {/* The menu button is where the search tabs' header has it, so it closes what it opened. */}
      <View style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center px-1.5 py-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            onPress={onClose}
            className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
            <Icon icon={ICONS.menu} size={20} />
          </Pressable>
          <View className="ml-2.5">
            <LogoWordmark height={32} />
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: insets.bottom + 16, gap: 10 }}>
        {MENU_CARDS.map((sections) => (
          <View key={sections[0].title} className="overflow-hidden rounded-2xl bg-surface py-1">
            {sections.map(({ title, items }) => {
              const open = !folded.includes(title);
              return (
                <View key={title}>
                  <SectionHeader title={title} open={open} onPress={() => toggle(title)} />
                  <Fold open={open}>{items.map(renderItem)}</Fold>
                </View>
              );
            })}
          </View>
        ))}
        <View className="flex-row pt-1.5">
          {MENU_FOOTER.map((item) => (
            <FooterLink key={item.title} title={item.title} icon={item.icon} onPress={() => openPlanned(item)} />
          ))}
        </View>
      </ScrollView>
      <SystemBarStrip />
    </Drawer>
  );
}
