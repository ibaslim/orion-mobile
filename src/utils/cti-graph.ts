import { ENTITY_TYPES, GRAPH_CATEGORIES, GRAPH_MAX_NODES, type GraphCategory } from '@/constants/cti-graph';

/** What a graph is about. */
export type GraphQuery =
  | { kind: 'category'; category: GraphCategory | 'all' }
  | { kind: 'search'; text: string; category: GraphCategory | 'all' }
  | { kind: 'report'; id: string }
  /** `type` is the server's name for it, such as `m_domain`. */
  | { kind: 'entity'; type: string; value: string };

export type GraphNode = {
  id: string;
  kind: 'category' | 'report' | 'entity';
  /** The server's type of an entity. */
  type: string;
  name: string;
  /** A report's, or the category itself. */
  category?: GraphCategory;
  /** What its graph is asked for by: a report's id or an entity's value. */
  value: string;
  /** The server's class of an entity, for its colour. */
  group?: string;
  summary?: string;
  published?: string;
  /** How sure the server is of an entity, or of a report's source: 0 to 1. */
  confidence?: number;
  role?: string;
  /** How many times an entity was found, in every report the server has. */
  evidence?: number;
  aliases: string[];
};

export type GraphLink = { from: string; to: string };

export type CtiGraph = {
  nodes: GraphNode[];
  links: GraphLink[];
  /** What was asked for: one is drawn in the middle, several around it. */
  roots: string[];
  /** The server has more reports than were asked for. */
  more: boolean;
  /** Left out to keep the graph readable. */
  hidden: number;
};

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function text(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).replace(/\s+/g, ' ').trim() || undefined;
}

const share = (value: unknown) => (typeof value === 'number' && value > 0 && value <= 1 ? value : undefined);

const CATEGORY_KEYS = new Set<string>(GRAPH_CATEGORIES.map(({ key }) => key));
const category = (value: unknown) => (typeof value === 'string' && CATEGORY_KEYS.has(value) ? (value as GraphCategory) : undefined);

/** "m_file_name" as "File name", for a type that isn't listed. */
export function entityLabel(type: string): string {
  const known = ENTITY_TYPES[type];
  if (known) return known.label;
  const words = type.replace(/^m_/, '').replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Entity';
}

function toNode(raw: Raw, id: string): GraphNode {
  const type = text(raw.type) ?? '';
  const key = text(raw._key) ?? id.split('/').slice(1).join('/');
  if (type === 'cluster') {
    const own = category(key);
    const name = GRAPH_CATEGORIES.find((item) => item.key === own)?.label ?? text(raw.label) ?? key;
    return { id, kind: 'category', type, name, category: own, value: key, aliases: [] };
  }
  if (type === 'document') {
    const name = text(raw.title) ?? text(raw.display_value) ?? text(raw.label) ?? 'Untitled report';
    return {
      id,
      kind: 'report',
      type,
      name,
      category: category(raw.cluster_id) ?? category(raw.module),
      value: text(raw.doc_id) ?? key,
      summary: text(raw.summary),
      published: text(raw.published),
      confidence: share(raw.source_reliability),
      aliases: [],
    };
  }
  const value = text(raw.value) ?? text(raw.display_value) ?? key;
  const evidence = Number(raw.evidence_count);
  return {
    id,
    kind: 'entity',
    type,
    name: text(raw.display_value) ?? value,
    value,
    group: text(raw.node_class),
    confidence: share(raw.confidence),
    role: text(raw.entity_role),
    evidence: evidence > 0 ? evidence : undefined,
    aliases: list(raw.aliases).flatMap((alias) => text(alias) ?? []),
  };
}

/** Everything linked to each node. */
export function neighbours(links: readonly GraphLink[]): Map<string, string[]> {
  const near = new Map<string, string[]>();
  const add = (id: string, other: string) => {
    const known = near.get(id);
    if (known) known.push(other);
    else near.set(id, [other]);
  };
  for (const { from, to } of links) {
    add(from, to);
    add(to, from);
  }
  return near;
}

/** The nodes outward from the roots, the best connected first at each step, then whatever isn't linked to them. */
function outward(ids: readonly string[], roots: readonly string[], near: Map<string, string[]>): string[] {
  const links = (id: string) => near.get(id)?.length ?? 0;
  const seen = new Set<string>();
  const order: string[] = [];
  for (const start of [roots, ...[...ids].sort((a, b) => links(b) - links(a)).map((id) => [id])]) {
    let step = start.filter((id) => !seen.has(id));
    while (step.length) {
      const next = new Set<string>();
      for (const id of step) {
        seen.add(id);
        order.push(id);
      }
      for (const id of step) for (const other of near.get(id) ?? []) if (!seen.has(other)) next.add(other);
      step = [...next].sort((a, b) => links(b) - links(a));
    }
  }
  return order;
}

/**
 * The graph in an answer from the server: a list of points, each with the link that reached it and the way
 * there. Every report is also linked to its category's point, and some to a second one. Unless the graph is
 * about the categories, those are left out: they hide the links that matter, and a report's colour already
 * says its category.
 */
export function readGraph(response: unknown, query: GraphQuery): CtiGraph {
  const answer = isRecord(response) ? response : {};
  const nodes = new Map<string, GraphNode>();
  const links = new Map<string, GraphLink>();
  const shows = (raw: Raw) =>
    raw.type !== 'cluster' || (query.kind === 'category' && (query.category === 'all' || raw._key === query.category));

  for (const item of list(answer.results).filter(isRecord)) {
    const path = isRecord(item.path) ? item.path : {};
    for (const raw of [item.vertex, ...list(path.vertices)].filter(isRecord)) {
      const id = text(raw._id);
      if (id && !nodes.has(id) && shows(raw)) nodes.set(id, toNode(raw, id));
    }
    for (const raw of [item.edge, ...list(path.edges)].filter(isRecord)) {
      const from = text(raw._from);
      const to = text(raw._to);
      if (from && to && from !== to && !links.has(`${to} ${from}`)) links.set(`${from} ${to}`, { from, to });
    }
  }

  const drawn = [...links.values()].filter(({ from, to }) => nodes.has(from) && nodes.has(to));
  const asked = [...list(answer.queried_ids), answer.queried_id, ...list(answer.matched_vertex_ids)];
  const found = [...new Set(asked.filter((id): id is string => typeof id === 'string' && nodes.has(id)))];
  const own = query.kind === 'report' ? [...nodes.values()].find((node) => node.kind === 'report' && node.value === query.id) : undefined;
  const near = neighbours(drawn);
  const order = outward([...nodes.keys()], own ? [own.id] : found, near);
  const kept = new Set(order.slice(0, GRAPH_MAX_NODES));
  const roots = own ? [own.id] : found.filter((id) => kept.has(id));
  return {
    nodes: order.slice(0, GRAPH_MAX_NODES).flatMap((id) => nodes.get(id) ?? []),
    links: drawn.filter(({ from, to }) => kept.has(from) && kept.has(to)),
    roots: roots.length ? roots : order.slice(0, 1),
    more: answer.limit_reached === true,
    hidden: Math.max(0, order.length - GRAPH_MAX_NODES),
  };
}

/** "25 reports, 11 entities", for what is on the screen. */
export function graphSummary({ nodes }: CtiGraph): string {
  const count = (kind: GraphNode['kind'], one: string, many: string) => {
    const total = nodes.filter((node) => node.kind === kind).length;
    return total ? [`${total} ${total === 1 ? one : many}`] : [];
  };
  return [...count('report', 'report', 'reports'), ...count('entity', 'entity', 'entities')].join(', ');
}
