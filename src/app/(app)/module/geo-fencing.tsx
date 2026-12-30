import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { GeoMap } from '@/components/geo/geo-map';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { SearchBar } from '@/components/search/search-bar';
import { GEO_FENCING } from '@/constants/modules';
import { useTransitionDone } from '@/hooks/use-transition-done';

/** Analysis > Geo Fencing. The plan for its layers is in docs/geo-fencing-analysis.md. */
export default function GeoFencingScreen() {
  return (
    <ModuleGate module={GEO_FENCING}>
      <GeoFencingMap />
    </ModuleGate>
  );
}

function GeoFencingMap() {
  const insets = useSafeAreaInsets();
  const arrived = useTransitionDone();
  const [query, setQuery] = useState('');
  return (
    // Ends above the navigation buttons, so nothing on the map is under them.
    <View style={{ paddingBottom: insets.bottom }} className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="border-b border-border bg-surface">
        <ModuleHeader title={GEO_FENCING.title} />
        <View className="px-3 pb-3">
          <SearchBar
            plain
            value={query}
            onChangeText={setQuery}
            onSubmit={() => Keyboard.dismiss()}
            onClear={() => setQuery('')}
            placeholder="Search a facility by name"
          />
        </View>
      </View>
      {arrived ? <GeoMap query={query} onSearchDone={() => setQuery('')} /> : null}
    </View>
  );
}
