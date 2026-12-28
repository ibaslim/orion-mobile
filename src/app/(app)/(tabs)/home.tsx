import { BottomTabBarHeightContext } from 'expo-router/build/layouts/Tabs';
import { useContext, useMemo, useState } from 'react';
import { PanResponder, RefreshControl, ScrollView, View } from 'react-native';

import { HomeDrawer } from '@/components/navigation/home-drawer';
import { HomeHeader } from '@/components/navigation/menu-header';
import { InsightsPanel } from '@/components/home/insights-panel';
import { useInsights } from '@/hooks/use-insights';

/** A drag to the right that starts this close to the left edge (dp) opens the menu. */
const EDGE_WIDTH = 40;
const EDGE_DRAG = 12;

/** Home: what the indexes hold, and a search field that opens the Search tab. */
export default function HomeTab() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { state, refreshing, retry, refresh } = useInsights();
  const dockHeight = useContext(BottomTabBarHeightContext) ?? 0;

  // Where the drag began is `moveX - dx`: `x0` is only set once the drag has been claimed.
  const edgePan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.moveX - g.dx < EDGE_WIDTH && g.dx > EDGE_DRAG && g.dx > Math.abs(g.dy) * 2,
        onPanResponderGrant: () => setMenuOpen(true),
      }),
    [],
  );

  return (
    <View {...edgePan.panHandlers} collapsable={false} className="flex-1 bg-page">
      <HomeHeader onMenu={() => setMenuOpen(true)} />
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: dockHeight + 24 }}>
        <InsightsPanel state={state} onRetry={retry} />
      </ScrollView>
      <HomeDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}
