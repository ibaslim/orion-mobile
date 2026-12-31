import { router } from 'expo-router';
import { memo, useCallback, useEffect, useRef, type ReactNode } from 'react';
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
import { useBuiltAhead } from '@/hooks/use-built-ahead';
import { closeSideMenu, toggleMenuSection, useSideMenuOpen, useUnfoldedSections } from '@/lib/side-menu';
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
      <Text className="flex-1 text-base leading-[22px] font-medium tracking-[-0.1px] text-content">{title}</Text>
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
      <Text className="text-[13px] leading-[18px] font-semibold tracking-[0.1px] text-content-muted">{title}</Text>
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

/**
 * What the menu covers: hidden from screen readers while it is open. `collapsable={false}`: React Native
 * leaves a plain view out, and hiding it put it back and attached everything in it again, so the phone drew
 * the whole screen anew in the first frame of the slide (0.1 to 0.2 s), and the menu seemed to jump.
 */
export function MenuBackdrop({ children }: { children: ReactNode }) {
  const open = useSideMenuOpen();
  return (
    <View
      collapsable={false}
      accessibilityElementsHidden={open}
      importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      className="flex-1">
      {children}
    </View>
  );
}

/**
 * The side menu, on Home and the search tabs, from the Figma design: cards of sections that fold, over the
 * whole screen. Every module is listed; those the user's licences don't include, or an inactive
 * subscription locks, have a lock and can't be opened. What isn't built yet opens a screen that says so.
 *
 * The tabs' layout draws it once for all of them. It is built ahead of its first opening, once the app has
 * a quiet moment, and stays built, so a tap opens it at once.
 */
export function HomeDrawer() {
  const visible = useSideMenuOpen();
  const built = useBuiltAhead(visible);
  // A session that ends with the menu open must not open the next one with it.
  useEffect(() => closeSideMenu, []);

  return built ? <Menu visible={visible} /> : null;
}

function Menu({ visible }: { visible: boolean }) {
  // What was picked runs once the menu has slid away: a screen opening at the same time would make both
  // stutter.
  const picked = useRef<(() => void) | null>(null);
  const closeThen = useCallback((action: () => void) => {
    picked.current = action;
    closeSideMenu();
  }, []);
  /** Closed without picking anything. */
  const close = useCallback(() => {
    picked.current = null;
    closeSideMenu();
  }, []);
  const onClosed = useCallback(() => {
    const action = picked.current;
    picked.current = null;
    action?.();
  }, []);

  return (
    <Drawer visible={visible} onClose={close} onClosed={onClosed}>
      <MenuContent onClose={close} closeThen={closeThen} />
    </Drawer>
  );
}

type MenuContentProps = {
  onClose: () => void;
  /** Closes the menu, then runs what was picked. */
  closeThen: (action: () => void) => void;
};

/** Apart from the panel, and memoised, so opening and closing the menu doesn't draw its rows again. */
const MenuContent = memo(function MenuContent({ onClose, closeThen }: MenuContentProps) {
  const insets = useSafeAreaInsets();
  const user = useAccessUser();
  const unfolded = useUnfoldedSections();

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
    <>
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
              const open = unfolded.includes(title);
              return (
                <View key={title}>
                  <SectionHeader title={title} open={open} onPress={() => toggleMenuSection(title)} />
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
    </>
  );
});
