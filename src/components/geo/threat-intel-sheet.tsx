import { View } from 'react-native';

import { LayerSheet } from '@/components/geo/layer-sheet';
import { ThreatMark } from '@/components/geo/threat-mark';
import { Choices, Group } from '@/components/search/search-filter-sheet';
import { Text } from '@/components/ui/text';
import { THREAT_CATEGORIES, THREAT_PAGE_SIZE, THREAT_PAGES, THREAT_PERIODS } from '@/constants/threat-intel';
import {
  setThreatPeriod,
  showAllThreatCategories,
  showThreatCategories,
  toggleThreatCategory,
  type ThreatState,
} from '@/services/threat-intel';
import { formatCount } from '@/utils/numbers';

type ThreatIntelSheetProps = { visible: boolean; onClose: () => void; state: ThreatState };

/** Which threat intel the map shows, and from how long ago. */
export function ThreatIntelSheet({ visible, onClose, state }: ThreatIntelSheetProps) {
  const { categories, counts, loaded, placed, period } = state;
  return (
    <LayerSheet
      visible={visible}
      onClose={onClose}
      title="Threat intel"
      options={THREAT_CATEGORIES}
      chosen={categories}
      count={loaded ? (category) => formatCount(counts[category] ?? 0) : undefined}
      marker={(category) => <ThreatMark category={category} />}
      onToggle={toggleThreatCategory}
      onClear={() => showThreatCategories([])}
      onSelectAll={showAllThreatCategories}>
      <View className="gap-3 pb-2">
        <Group title="Period">
          <Choices options={THREAT_PERIODS} value={period} onChange={setThreatPeriod} />
        </Group>
        <Text className="text-[13px] text-content-muted">
          {loaded
            ? `${formatCount(placed.length)} of ${formatCount(loaded)} records name a city the map can find.`
            : `The newest ${THREAT_PAGE_SIZE * THREAT_PAGES} of each kind, where they name a city.`}
        </Text>
      </View>
    </LayerSheet>
  );
}
