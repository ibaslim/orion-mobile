import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleHeader } from '@/components/navigation/menu-header';
import { FilterButton } from '@/components/search/filter-button';
import { SearchBar, type SearchBarProps } from '@/components/search/search-bar';

type ModuleSearchHeaderProps = Omit<SearchBarProps, 'plain'> & {
  title: string;
  /** Filters in use, shown on the filter button. */
  filterCount: number;
  onFilters: () => void;
  /** Under the bar: the module's tabs, which draw the header's bottom line themselves. */
  children?: ReactNode;
};

/** An Intelligence module's header, from the Figma design: its name over the search bar and the filters. */
export function ModuleSearchHeader({ title, filterCount, onFilters, children, ...bar }: ModuleSearchHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className={`bg-surface ${children ? '' : 'border-b border-border'}`}>
      <ModuleHeader title={title} />
      <View className={`flex-row items-center gap-1.5 pl-3 pr-1.5 ${children ? 'pb-1' : 'pb-3'}`}>
        <View className="flex-1">
          <SearchBar plain {...bar} />
        </View>
        <FilterButton plain count={filterCount} onPress={onFilters} />
      </View>
      {children ? <View className="px-5">{children}</View> : null}
    </View>
  );
}
