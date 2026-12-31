import { router } from 'expo-router';

import { GRAPH_CATEGORIES } from '@/constants/cti-graph';
import type { GraphQuery } from '@/utils/cti-graph';

/** What the CTI graph's screen can be opened around. A search is typed on the screen itself. */
type Focus = Exclude<GraphQuery, { kind: 'search' }>;

const NAME_LENGTH = 160;

/** Opens the CTI graph around something, over the current screen, so that Back returns to it. */
export function openGraph(focus: Focus, name: string) {
  const [around, value] =
    focus.kind === 'report'
      ? ['report', focus.id]
      : focus.kind === 'entity'
        ? [focus.type, focus.value]
        : ['category', focus.category];
  router.push({ pathname: '/module/cti-graph', params: { around, value, name: name.slice(0, NAME_LENGTH) } });
}

/** The other way: what the screen was opened around, if anything. */
export function focusFrom({ around, value }: { around?: string; value?: string }): Focus | undefined {
  if (!around || !value) return undefined;
  if (around === 'report') return { kind: 'report', id: value };
  if (around !== 'category') return { kind: 'entity', type: around, value };
  const known = GRAPH_CATEGORIES.find(({ key }) => key === value);
  return known && { kind: 'category', category: known.key };
}
