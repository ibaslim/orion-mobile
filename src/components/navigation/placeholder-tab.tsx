import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';

type PlaceholderTabProps = {
  /** Heading at the top. Leave out for a screen that starts with its own content. */
  title?: string;
  description?: string;
  children?: ReactNode;
};

/** Screen for a tab whose content is not built yet. Leaves room above the tab bar. */
export function PlaceholderTab({ title, description, children }: PlaceholderTabProps) {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const insets = useSafeAreaInsets();
  useLowerCurtain();

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-slate-50 dark:bg-slate-950">
      <ScrollView
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: tabBarHeight + 24, gap: 20 }}>
        {title ? (
          <View className="gap-1">
            <Text accessibilityRole="header" className="text-[28px] font-bold leading-9 text-content">
              {title}
            </Text>
            {description ? <Text className="text-base font-medium text-content-muted">{description}</Text> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </View>
  );
}
