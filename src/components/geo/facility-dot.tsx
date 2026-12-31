import { View } from 'react-native';

import { FACILITY_TYPES, type FacilityType } from '@/constants/facilities';

const COLORS = new Map(FACILITY_TYPES.map(({ key, color }) => [key, color]));

/** A colour used on the map, ringed so the darkest ones show in the dark theme. */
export function ColorDot({ color }: { color: string | undefined }) {
  return <View style={{ backgroundColor: color }} className="size-3 rounded-full border border-white" />;
}

/** A facility type's colour. */
export function FacilityDot({ type }: { type: FacilityType }) {
  return <ColorDot color={COLORS.get(type)} />;
}
