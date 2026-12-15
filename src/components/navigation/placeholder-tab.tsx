import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type PlaceholderTabProps = {
  /** Heading at the top. Leave out for a screen that starts with its own content. */
  title?: string;
  description?: string;
  children?: ReactNode;
};

/** Screen for a tab whose content is not built yet. Leaves room above the floating tab bar. */
export function PlaceholderTab({ title, description, children }: PlaceholderTabProps) {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-slate-50 dark:bg-slate-950">
      <ScrollView
        // Taps on results and buttons work while the keyboard is up; dragging the list closes it.
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: tabBarHeight + 24, gap: 20 }}>
        {title ? (
          <View className="gap-1">
            <Text accessibilityRole="header" className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
              {title}
            </Text>
            {description ? <Text className="text-base text-slate-500 dark:text-slate-400">{description}</Text> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </View>
  );
}
