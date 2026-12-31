import { LABEL_HEIGHT, LABEL_WIDTH, NODE_SIZE } from '@/constants/cti-graph';
import { neighbours, type CtiGraph, type GraphNode } from '@/utils/cti-graph';

/**
 * Where each node goes: what was asked for in the middle, what it is linked to on a ring around it, what
 * those are linked to on the next. The web app lets the nodes push and pull each other until they settle,
 * which takes seconds on a phone and lands somewhere else every time; this is worked out once.
 */
export type Spot = {
  x: number;
  y: number;
  /** The zoom from which its label has room. */
  labelFrom: number;
  /** How wide its label is, about. */
  wide: number;
};

export type GraphLayout = {
  spots: Map<string, Spot>;
  width: number;
  height: number;
  /** The zoom from which no two nodes touch. Further out they are drawn smaller. */
  roomy: number;
};

/** Free between two nodes beside each other, in dp at a zoom of 1. */
const GAP = 16;
/** Categories have room for their name too. */
const CATEGORY_GAP = 32;
/** Between one ring and the next. */
const RING = 86;
/** Many nodes on one ring stand in rows, so the ring stays small. */
const ROW = 42;
const MAX_ROWS = 4;
/** The rings are drawn taller than wide to fill a phone's screen, up to this much. */
const MAX_STRETCH = 1.4;
/** About how wide a letter of a label is, in dp. */
const LETTER = 6.2;

/** `room` is what it takes up on its ring. */
type Branch = { id: string; room: number; children: Branch[] };

/** Each node under the one it was first reached from. */
function branches(graph: CtiGraph): Branch[] {
  const near = neighbours(graph.links);
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  // Alike beside alike, so the colours form groups.
  const sortKey = (id: string) => {
    const node = nodes.get(id);
    return node ? `${node.kind} ${node.type} ${node.category ?? ''}` : '';
  };
  const branch = (id: string): Branch => {
    const kind = nodes.get(id)?.kind ?? 'report';
    return { id, room: NODE_SIZE[kind] + (kind === 'category' ? CATEGORY_GAP : GAP), children: [] };
  };
  const seen = new Set<string>();
  const grow = (ids: readonly string[]): Branch[] => {
    const roots = ids.filter((id) => !seen.has(id)).map(branch);
    roots.forEach(({ id }) => seen.add(id));
    let step = roots;
    while (step.length) {
      const next: Branch[] = [];
      for (const parent of step) {
        const reached = (near.get(parent.id) ?? []).filter((id) => !seen.has(id));
        for (const id of [...new Set(reached)].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))) {
          seen.add(id);
          const child = branch(id);
          parent.children.push(child);
          next.push(child);
        }
      }
      step = next;
    }
    return roots;
  };
  const roots = grow(graph.roots);
  // Not linked to what was asked for. The nodes come best connected first.
  for (const { id } of graph.nodes) roots.push(...grow([id]));
  return roots;
}

const depthOf = (branch: Branch): number => 1 + Math.max(0, ...branch.children.map(depthOf));

/** `tall` is the height it is drawn in over the width. */
export function layoutGraph(graph: CtiGraph, tall: number): GraphLayout {
  const stretch = Math.min(Math.max(tall, 1), MAX_STRETCH);
  const top = branches(graph);
  const places = new Map<string, { x: number; y: number }>();
  // One goes in the middle, several on the first ring.
  const middle = top.length === 1 ? top[0] : undefined;
  if (middle) places.set(middle.id, { x: 0, y: 0 });
  const first = middle ? middle.children : top;
  const depth = Math.max(0, ...first.map(depthOf));

  const radius = (ring: number, start: number, rows: number) => start + ring * (RING + (rows - 1) * ROW);
  /** The angle a branch needs to keep its nodes apart. */
  const needs = (branch: Branch, ring: number, start: number, rows: number): number => {
    const own = branch.room / radius(ring, start, rows);
    if (!branch.children.length) return own / rows;
    return Math.max(own, branch.children.reduce((sum, child) => sum + needs(child, ring + 1, start, rows), 0));
  };
  /** Where the ring closes, the first and last can stand in the same row, so they get a full space between them. */
  const close = (start: number, rows: number) => ((1 - 1 / rows) * (NODE_SIZE.entity + GAP)) / start;
  const total = (start: number, rows: number) =>
    first.reduce((sum, branch) => sum + needs(branch, 0, start, rows), close(start, rows));

  let best = { start: RING, rows: 1, outer: Infinity };
  for (let rows = 1; rows <= MAX_ROWS; rows++) {
    let start = RING;
    while (total(start, rows) > 2 * Math.PI) start *= 1.08;
    const outer = radius(Math.max(depth - 1, 0), start, rows) + (rows - 1) * ROW;
    if (outer < best.outer) best = { start, rows, outer };
  }

  const { start, rows } = best;
  const turns = new Map<number, number>();
  const place = (list: readonly Branch[], ring: number, from: number, spread: number) => {
    let angle = from;
    for (const branch of list) {
      const width = needs(branch, ring, start, rows) * spread;
      const leaf = !branch.children.length;
      const turn = turns.get(ring) ?? 0;
      if (leaf) turns.set(ring, turn + 1);
      const away = radius(ring, start, rows) + (leaf ? (turn % rows) * ROW : 0);
      const at = angle + width / 2;
      places.set(branch.id, { x: Math.cos(at) * away, y: Math.sin(at) * away * stretch });
      const inner = branch.children.reduce((sum, child) => sum + needs(child, ring + 1, start, rows) * spread, 0);
      place(branch.children, ring + 1, at - inner / 2, spread);
      angle += width;
    }
  };
  if (first.length) place(first, 0, -Math.PI / 2, (2 * Math.PI) / total(start, rows));

  // Centred on all of it, which can be longer on one side of the middle.
  const all = [...places.values()];
  const [left, right] = [Math.min(...all.map(({ x }) => x)), Math.max(...all.map(({ x }) => x))];
  const [high, low] = [Math.min(...all.map(({ y }) => y)), Math.max(...all.map(({ y }) => y))];
  for (const spot of all) {
    spot.x -= (left + right) / 2;
    spot.y -= (high + low) / 2;
  }
  const width = right - left + NODE_SIZE.category;
  const height = low - high + NODE_SIZE.category + LABEL_HEIGHT;
  return { ...withLabels(graph, places), width, height };
}

/** Labels are placed in this order, and one that comes later gives way. */
const rank = (node: GraphNode, roots: ReadonlySet<string>) =>
  roots.has(node.id) ? 0 : node.kind === 'category' ? 1 : node.kind === 'entity' ? 2 : 3;

/**
 * From which zoom each label covers no other node and no label before it. Nodes and labels keep their size
 * while the distances between them grow, so two that overlap come apart at some zoom and stay apart.
 */
function withLabels(graph: CtiGraph, places: Map<string, { x: number; y: number }>): Pick<GraphLayout, 'spots' | 'roomy'> {
  const roots = new Set(graph.roots);
  const nodes = graph.nodes
    .flatMap((node) => {
      const at = places.get(node.id);
      const wide = Math.min(node.name.length * LETTER, LABEL_WIDTH);
      return at ? [{ node, ...at, size: NODE_SIZE[node.kind], wide }] : [];
    })
    .sort((a, b) => rank(a.node, roots) - rank(b.node, roots));
  /** The zoom at which a gap of `apart`, with a fixed `offset` added, reaches `room`. */
  const clears = (apart: number, offset: number, room: number) => {
    if (apart > 0) return (room - offset) / apart;
    if (apart < 0) return (room + offset) / -apart;
    return Math.abs(offset) >= room ? 0 : Infinity;
  };
  const spots = new Map<string, Spot>();
  let roomy = 0;
  nodes.forEach((own, index) => {
    const below = own.size / 2 + LABEL_HEIGHT / 2;
    let labelFrom = 0;
    nodes.forEach((other, position) => {
      if (other === own) return;
      const dx = Math.abs(own.x - other.x);
      const dy = own.y - other.y;
      const sideways = (room: number) => (dx ? room / dx : Infinity);
      labelFrom = Math.max(
        labelFrom,
        Math.min(sideways((own.wide + other.size) / 2), clears(dy, below, (LABEL_HEIGHT + other.size) / 2)),
      );
      if (position > index) return;
      roomy = Math.max(roomy, ((own.size + other.size) / 2 + 4) / Math.max(Math.hypot(dx, dy), 1));
      const others = other.size / 2 + LABEL_HEIGHT / 2;
      labelFrom = Math.max(labelFrom, Math.min(sideways((own.wide + other.wide) / 2 + 4), clears(dy, below - others, LABEL_HEIGHT)));
    });
    spots.set(own.node.id, { x: own.x, y: own.y, labelFrom, wide: own.wide });
  });
  return { spots, roomy };
}
