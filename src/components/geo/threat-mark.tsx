import { View } from 'react-native';

import { ICONS } from '@/constants/icons';
import { MIXED_COLOR, THREAT_CATEGORIES, THREAT_INK, type ThreatCategory } from '@/constants/threat-intel';

const MARKS = new Map(THREAT_CATEGORIES.map(({ key, color, icon }) => [key as ThreatCategory, { color, icon }]));
const MIXED = { color: MIXED_COLOR, icon: ICONS.layers };

/** A kind of threat intel as its marker on the map; without one, the marker for several kinds. */
export function ThreatMark({ category }: { category?: ThreatCategory }) {
  const { color, icon: Glyph } = (category && MARKS.get(category)) ?? MIXED;
  return (
    <View style={{ backgroundColor: color }} className="size-6 items-center justify-center rounded-full">
      <Glyph size={14} strokeWidth={2.3} color={THREAT_INK} />
    </View>
  );
}
