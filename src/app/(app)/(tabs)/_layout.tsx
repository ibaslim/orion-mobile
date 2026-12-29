import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { HomeDrawer, MenuBackdrop } from '@/components/navigation/home-drawer';
import { TabDock } from '@/components/navigation/tab-dock';
import { APP_TABS } from '@/constants/app-tabs';

/** The main tabs. TabDock is the bar; screens opened from a tab sit above it in the stack. */
export const unstable_settings = { anchor: 'home' };

export default function TabsLayout() {
  const reduceMotion = useReducedMotion();
  return (
    <View className="flex-1">
      <MenuBackdrop>
        <Tabs
          backBehavior="initialRoute"
          screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'fade' }}
          tabBar={(props) => <TabDock {...props} tabs={APP_TABS} />}>
          {APP_TABS.map((tab) => (
            <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
          ))}
        </Tabs>
      </MenuBackdrop>
      <HomeDrawer />
    </View>
  );
}
