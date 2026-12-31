import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import {
  ENTITY_COLORS,
  ENTITY_TYPES,
  GRAPH_CATEGORIES,
  GRAPH_INK,
  OTHER_ENTITY_COLOR,
  OTHER_ENTITY_ICON,
} from '@/constants/cti-graph';
import { ICONS } from '@/constants/icons';
import type { GraphNode } from '@/utils/cti-graph';

const CATEGORIES = new Map<string, (typeof GRAPH_CATEGORIES)[number]>(GRAPH_CATEGORIES.map((item) => [item.key, item]));

/** Its category's name for a report, such as "Leak report". */
export const reportName = (category: GraphNode['category']) => (category && CATEGORIES.get(category)?.one) ?? 'Report';
export const reportType = (category: GraphNode['category']) => category && CATEGORIES.get(category)?.report;

/** A report or a category is a filled circle in its colour, something reports mention is a ring. `plain` leaves out the icon. */
export function NodeMark({ node, size, plain = false }: { node: GraphNode; size: number; plain?: boolean }) {
  const icon = Math.round(size * (node.kind === 'category' ? 0.46 : 0.54));
  if (node.kind === 'entity') {
    const color = ENTITY_COLORS[node.group ?? ''] ?? OTHER_ENTITY_COLOR;
    return (
      <View
        style={{ width: size, height: size, borderRadius: size / 2, borderColor: color, borderWidth: 2 }}
        className="items-center justify-center bg-surface">
        {plain ? null : <Icon icon={ENTITY_TYPES[node.type]?.icon ?? OTHER_ENTITY_ICON} size={icon} />}
      </View>
    );
  }
  const category = node.category && CATEGORIES.get(node.category);
  const Glyph = category?.icon ?? ICONS.file;
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: category?.color ?? '#94a3b8' }}
      className="items-center justify-center">
      {plain ? null : <Glyph size={icon} strokeWidth={2.2} color={GRAPH_INK} />}
    </View>
  );
}
