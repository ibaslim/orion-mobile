import { FacilityDot } from '@/components/geo/facility-dot';
import { LayerSheet } from '@/components/geo/layer-sheet';
import { FACILITY_TYPES, type FacilityType } from '@/constants/facilities';
import { useFacilityCount, useFacilityTypes } from '@/hooks/use-facilities';
import { showAllFacilityTypes, showFacilityTypes, toggleFacilityType } from '@/services/facilities';
import { formatCount } from '@/utils/numbers';

/** On its own: drawing every row again at each count slowed the download to a crawl. */
function FacilityCount({ type, live }: { type: FacilityType; live: boolean }) {
  return formatCount(useFacilityCount(type, live));
}

type FacilityTypesSheetProps = {
  visible: boolean;
  onClose: () => void;
};

/** Which facilities the map shows. */
export function FacilityTypesSheet({ visible, onClose }: FacilityTypesSheetProps) {
  const types = useFacilityTypes();
  return (
    <LayerSheet
      visible={visible}
      onClose={onClose}
      title="Facilities"
      options={FACILITY_TYPES}
      chosen={types}
      count={(type) => <FacilityCount type={type} live={visible} />}
      marker={(type) => <FacilityDot type={type} />}
      onToggle={toggleFacilityType}
      onClear={() => showFacilityTypes([])}
      onSelectAll={showAllFacilityTypes}
    />
  );
}
