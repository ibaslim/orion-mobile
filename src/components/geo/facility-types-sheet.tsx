import { FacilityDot } from '@/components/geo/facility-dot';
import { LayerSheet } from '@/components/geo/layer-sheet';
import { FACILITY_TYPES } from '@/constants/facilities';
import {
  showAllFacilityTypes,
  showFacilityTypes,
  toggleFacilityType,
  type FacilitiesState,
} from '@/services/facilities';

type FacilityTypesSheetProps = {
  visible: boolean;
  onClose: () => void;
  state: Pick<FacilitiesState, 'types' | 'counts'>;
};

/** Which facilities the map shows. */
export function FacilityTypesSheet({ visible, onClose, state: { types, counts } }: FacilityTypesSheetProps) {
  return (
    <LayerSheet
      visible={visible}
      onClose={onClose}
      title="Facilities"
      options={FACILITY_TYPES}
      chosen={types}
      counts={counts}
      marker={(type) => <FacilityDot type={type} />}
      onToggle={toggleFacilityType}
      onClear={() => showFacilityTypes([])}
      onSelectAll={showAllFacilityTypes}
    />
  );
}
