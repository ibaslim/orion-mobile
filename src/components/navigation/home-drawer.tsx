import { router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LICENSE_LABELS } from '@/components/account/account-card';
import { LogoMark } from '@/components/logo-mark';
import { Drawer } from '@/components/ui/drawer';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { MODULES, SEARCH_MODES } from '@/constants/modules';
import { useAccessUser } from '@/hooks/use-access';
import type { SearchMode } from '@/services/search';
import type { AppIcon } from '@/types/ui';
import { isSearchOffered, moduleAccess, searchAccess, type AccessDecision } from '@/utils/access';
import type { ModuleRequirement } from '@/utils/licenses';

type RowProps = {
  title: string;
  icon: AppIcon;
  /** What opens it, when it is locked: the licence that adds it, or an active subscription. */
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
  /** The search Home has open. Left out inside a module, where the module's own row is marked. */
  mode?: SearchMode;
  onSelectMode: (mode: SearchMode) => void;
};

/**
 * The menu on Home and in the modules: which search Home runs, then the modules, each with its own
 * screen. From one module to another the screen is replaced, so back always returns to Home. Locked modules
 * name the licence that adds them (spec §5.2). Searches the user's licences don't include aren't listed;
 * one locked by the subscription can still be chosen, and Home then shows why in place of its search bar.
 */
export function HomeDrawer({ visible, onClose, mode, onSelectMode }: HomeDrawerProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const inModule = MODULES.some(({ href }) => href === pathname);
  const user = useAccessUser();
  const lockLabel = (access: AccessDecision) => {
    if (access.allowed) return undefined;
    return access.reason === 'license' ? LICENSE_LABELS[access.needs] : 'Active subscription';
  };
  const lockedBy = (requires: ModuleRequirement) => lockLabel(moduleAccess(user, requires));
  const searches = SEARCH_MODES.filter(({ value }) => isSearchOffered(user, value));

  return (
    <Drawer visible={visible} onClose={onClose}>
      <View style={{ paddingTop: insets.top + 12 }} className="flex-row items-center gap-3 px-6 pb-4">
        <LogoMark size={28} />
        <Text className="flex-1 text-base font-semibold text-content">Orion Intelligence</Text>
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
                onPress={() => {
                  onClose();
                  onSelectMode(value);
                }}
              />
            ))}
          </Group>
        ) : null}
        <Group title="Modules">
          {MODULES.map(({ title, icon, requires, href }) => {
            const lock = lockedBy(requires);
            return (
              <DrawerRow
                key={title}
                title={title}
                icon={icon}
                selected={href === pathname}
                lockedBy={lock}
                onPress={
                  href && !lock
                    ? () => {
                        onClose();
                        if (href === pathname) return;
                        if (inModule) router.replace(href);
                        else router.push(href);
                      }
                    : undefined
                }
              />
            );
          })}
        </Group>
      </ScrollView>
    </Drawer>
  );
}
