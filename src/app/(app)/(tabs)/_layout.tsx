import { Tabs } from 'expo-router';

import { TabDock } from '@/components/navigation/tab-dock';
import { APP_TABS } from '@/constants/app-tabs';

/** The four main tabs. The floating TabDock is the bar; screens opened from a tab sit above it in the stack. */
export const unstable_settings = { anchor: 'home' };

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabDock {...props} tabs={APP_TABS} />}>
      {APP_TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
