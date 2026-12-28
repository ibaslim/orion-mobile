import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterButton } from '@/components/search/filter-button';
import { SearchBar, type SearchBarProps } from '@/components/search/search-bar';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';

type SearchHeaderProps = Omit<SearchBarProps, 'plain'> & {
  onMenu: () => void;
  /** Filters in use, shown on the filter button. */
  filterCount: number;
  onFilters: () => void;
  /** The search can't be used: only the menu button is left, and the screen says why. */
  locked: boolean;
  /** Under the bar, e.g. the result tabs, which draw the header's bottom line themselves. */
  children?: ReactNode;
};

/** The Search and IOC tabs' header, from the Figma design: the menu, the search bar and the filters. */
export function SearchHeader({ onMenu, filterCount, onFilters, locked, children, ...bar }: SearchHeaderProps) {
  useLowerCurtain();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className={`bg-surface ${children ? '' : 'border-b border-border'}`}>
      <View className="flex-row items-center gap-1.5 px-1.5 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menu"
          accessibilityHint="Open a module"
          onPress={onMenu}
          className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
          <Icon icon={ICONS.menu} size={20} />
        </Pressable>
        {locked ? null : (
          <>
            <View className="flex-1">
              <SearchBar plain {...bar} />
            </View>
            <FilterButton plain count={filterCount} onPress={onFilters} />
          </>
        )}
      </View>
      {children}
    </View>
  );
}
