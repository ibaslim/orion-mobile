import { router } from 'expo-router';
import { useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/logo-mark';
import { Drawer } from '@/components/ui/drawer';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { MODULES, SEARCH_MODES } from '@/constants/modules';
import { useAccessUser } from '@/hooks/use-access';
import { useBranding } from '@/hooks/use-branding';
import type { SearchMode } from '@/services/search';
import type { AppIcon } from '@/types/ui';
import { isModuleOffered, isSearchOffered, moduleAccess, searchAccess, type AccessDecision } from '@/utils/access';

type RowProps = {
  title: string;
  icon: AppIcon;
  /** What opens it, when it is locked: an active subscription. */
  lockedBy?: string;
  selected?: boolean;
  /** Left out when the row can't be opened. */
  onPress?: () => void;
};

function DrawerRow({ title, icon, lockedBy, selected = false, onPress }: RowProps) {
  const muted = !!lockedBy && !selected;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lockedBy ? `${title}, needs ${lockedBy}` : title}
      accessibilityState={{ selected, disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 py-2 active:bg-surface-muted ${selected ? 'bg-surface-muted' : ''}`}>
      <View className="w-5 items-center">
        <Icon icon={icon} size={20} tone={selected ? 'primary' : 'muted'} />
      </View>
      <Text className={`flex-1 text-[15px] font-medium ${muted ? 'text-content-muted' : 'text-content'}`}>{title}</Text>
      {lockedBy ? (
        <View className="flex-row items-center gap-1">
          <Icon icon={ICONS.locked} size={12} tone="muted" />
          <Text className="text-xs text-content-muted">{lockedBy}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <Text accessibilityRole="header" className="px-3 pb-2 text-[13px] font-medium text-content-muted">
        {title}
      </Text>
      {children}
    </View>
  );
}

type HomeDrawerProps = {
  visible: boolean;
  onClose: () => void;
  /** The search Home has open. */
  mode: SearchMode;
  onSelectMode: (mode: SearchMode) => void;
};

/**
 * The menu on Home: which search Home runs, then the modules, each with its own
 * screen. Modules have a back button instead of this menu. Searches and modules the user's licences don't
 * include aren't listed. Those locked by the subscription are, with a lock: a search can still be chosen,
 * and Home then shows why in place of its search bar; a module can't be opened.
 */
export function HomeDrawer({ visible, onClose, mode, onSelectMode }: HomeDrawerProps) {
  const insets = useSafeAreaInsets();
  const user = useAccessUser();
  const { appName } = useBranding();
  // Only the subscription can lock what is listed: what the licences leave out is hidden.
  const lockLabel = (access: AccessDecision) => (access.allowed ? undefined : 'Active subscription');
  const searches = SEARCH_MODES.filter(({ value }) => isSearchOffered(user, value));
  const modules = MODULES.filter(({ requires }) => isModuleOffered(user, requires));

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

  return (
    <Drawer visible={visible} onClose={onClose} onClosed={onClosed}>
      <View style={{ paddingTop: insets.top + 12 }} className="flex-row items-center gap-3 px-6 pb-4">
        <LogoMark size={28} />
        <Text numberOfLines={1} className="flex-1 text-base font-semibold text-content">
          {appName}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 24 }}>
        {searches.length > 0 ? (
          <Group title="Search">
            {searches.map(({ value, label, icon }) => (
              <DrawerRow
                key={value}
                title={label}
                icon={icon}
                selected={value === mode}
                lockedBy={lockLabel(searchAccess(user, value))}
                onPress={() => closeThen(() => onSelectMode(value))}
              />
            ))}
          </Group>
        ) : null}
        {modules.length > 0 ? (
          <Group title="Modules">
            {modules.map(({ title, icon, requires, href }) => {
              const lock = lockLabel(moduleAccess(user, requires));
              return (
                <DrawerRow
                  key={title}
                  title={title}
                  icon={icon}
                  lockedBy={lock}
                  onPress={href && !lock ? () => closeThen(() => router.push(href)) : undefined}
                />
              );
            })}
          </Group>
        ) : null}
      </ScrollView>
    </Drawer>
  );
}
