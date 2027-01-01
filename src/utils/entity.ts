/**
 * Entity Lookup records as the app shows them, and Wanted List's reader (`toEntity`). The server passes on
 * what it finds as it is: most fields are optional, and one value or a list of them can stand in any field.
 */
import { countryName } from '@/constants/countries';
import { formatDay, parseDay } from '@/utils/calendar';

export type RawEntity = Record<string, unknown>;

export type FactTone = 'danger' | 'warning' | 'muted';
/** `tone` colours the value, when it is good to notice. */
export type EntityFact = { label: string; value: string; tone?: FactTone };
/** `label` says what kind of value it is, where a list mixes several. */
export type EntityListItem = { label?: string; value: string };
export type EntityList = { title: string; items: EntityListItem[] };

/** `note` is beside the name, `about` under it, and `status` last, after a dot in `tone`'s colour. */
export type EntitySummary = { note?: string; about: string; status: string; tone?: FactTone };

export type Entity = {
  id: string;
  name: string;
  /** Marked with a red dot: it is on a wanted or sanctions list, or a danger by itself. */
  flagged?: boolean;
  /** What it is: "Person · Sanctions list". */
  kind: string;
  /** Only when the record says so: the server's data often has no status. */
  status?: { label: string; active: boolean };
  /** Its card as a table of these, in place of the name over two lines (Software Scanner's design). */
  rows?: EntityFact[];
  /** What its card says in place of `kind`, `changed` and `status`, where the two differ. */
  card?: EntitySummary;
  /** Which of the lookup's tabs (`Lookup.groups`) it is under. */
  group?: string;
  /** One more line on its card: a country, or a version and size. */
  detail?: string;
  /** When the record last changed. */
  changed?: string;
  description?: string;
  link?: string;
  facts: EntityFact[];
  topics: string[];
  lists: EntityList[];
  summary?: string;
  raw: RawEntity;
};

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';

/** Every value of the given fields, without blanks and repeats (letter case aside). */
export function valuesOf(raw: RawEntity, ...keys: string[]): string[] {
  const seen = new Set<string>();
  return keys
    .flatMap((key) => raw[key])
    .map(clean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export const firstOf = (raw: RawEntity, ...keys: string[]): string | undefined => valuesOf(raw, ...keys)[0];

/** "PublicBody" → "Public body", "crime.war" → "Crime war". */
export function sentence(value: string): string {
  const words = value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A full date as "3 Dec 2026". A year alone, or anything else, stays as sent. */
export function dateText(value: string | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  const date = value.length === 10 ? parseDay(value) : new Date(value);
  return date && !Number.isNaN(date.getTime()) ? formatDay(date) : value;
}

/** OpenSanctions' topic codes that don't read well by themselves. */
const TOPICS: Record<string, string> = {
  sanction: 'Sanctions',
  'sanction.linked': 'Linked to sanctions',
  'sanction.counter': 'Counter-sanctions',
  'role.pep': 'Politically exposed',
  'role.rca': 'Close associate',
  poi: 'Person of interest',
  'reg.action': 'Regulator action',
  'reg.warn': 'Regulator warning',
  'export.control': 'Export controls',
};

const topicLabel = (topic: string) => TOPICS[topic.toLowerCase()] ?? sentence(topic);

/** The list a record is on, by the topic that matters most. */
function listName(topics: string[]): string | undefined {
  const has = (topic: string) => topics.some((item) => item.toLowerCase() === topic);
  if (has('wanted')) return 'Wanted list';
  if (has('sanction')) return 'Sanctions list';
  if (has('debarment')) return 'Debarment list';
  return topics.length ? topicLabel(topics[0]) : undefined;
}

const ACRONYMS = new Set(['ofac', 'repet', 'fbi', 'interpol']);

/** A source's code as a name: "us_ofac_sdn" → "US OFAC SDN", "us_sam_exclusions" → "US SAM Exclusions". */
const sourceName = (code: string) =>
  code
    .split('_')
    .map((word) =>
      word.length <= 3 || ACRONYMS.has(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');

const IDENTIFIERS: readonly [label: string, key: string][] = [
  ['ID number', 'id_number'],
  ['Passport', 'passport_number'],
  ['Tax number', 'tax_number'],
  ['Registration number', 'registration_number'],
  ['IMO number', 'imo_number'],
];
const CONTACTS: readonly [label: string, key: string][] = [
  ['Email', 'email'],
  ['Phone', 'phone'],
  ['Website', 'website'],
];

const labelled = (raw: RawEntity, fields: readonly [string, string][]): EntityListItem[] =>
  fields.flatMap(([label, key]) => valuesOf(raw, key).map((value) => ({ label, value })));

const plain = (values: string[]): EntityListItem[] => values.map((value) => ({ value }));

const isRecord = (value: unknown): value is RawEntity =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The records in a lookup's answer, wherever it holds them: the places the web's `cardsData` looks. */
export function readEntities(answer: unknown, toRecord: (raw: RawEntity, fallbackId: string) => Entity): Entity[] {
  const { cards_data: cards, data, result } = isRecord(answer) ? answer : {};
  const inside = (value: unknown) => (isRecord(value) ? [value.cards_data, value.result] : [value]);
  const records = [cards, ...inside(data), ...inside(result)].find(Array.isArray);
  // Never read an answer without a list as "no matches": that would clear someone who may be listed.
  if (!records) throw new Error('The server’s answer had no results in it');
  return records.filter(isRecord).map((raw, index) => toRecord(raw, `entity-${index}`));
}

/** A Wanted List record. */
export function toEntity(raw: RawEntity, fallbackId: string): Entity {
  const name = firstOf(raw, 'name', 'caption', 'entity') ?? 'Unnamed entity';
  const topics = valuesOf(raw, 'topics');
  const schema = firstOf(raw, 'schema');
  const status = firstOf(raw, 'status');
  const countries = valuesOf(raw, 'country').map(countryName).join(', ');
  const nationalities = valuesOf(raw, 'nationality', 'citizenship').map(countryName);
  const changed = dateText(firstOf(raw, 'last_change'));
  const aliases = valuesOf(raw, 'alias', 'weak_alias', 'previous_name').filter(
    (alias) => alias.toLowerCase() !== name.toLowerCase(),
  );
  const authority = valuesOf(raw, 'authority').join(', ');

  const facts: [string, string | undefined][] = [
    ['First seen', dateText(firstOf(raw, 'first_seen'))],
    ['Last changed', changed],
    ['Program', valuesOf(raw, 'program', 'program_id').join(', ')],
    // Who listed it, or failing that the lists it was found on.
    authority ? ['Authority', authority] : ['Sources', valuesOf(raw, 'datasets').map(sourceName).join(', ')],
    ['Status', status ? sentence(status) : undefined],
    ['Country', countries],
    // Beyond the design: these tell people who share a name apart.
    ['Date of birth', valuesOf(raw, 'birth_date').map(dateText).join(', ')],
    ['Place of birth', valuesOf(raw, 'birth_place').join(', ')],
    ['Gender', valuesOf(raw, 'gender').map(sentence).join(', ')],
  ];
  const lists: EntityList[] = [
    { title: 'Aliases', items: plain(aliases) },
    { title: 'Nationality', items: plain(nationalities) },
    { title: 'Addresses', items: plain(valuesOf(raw, 'address')) },
    { title: 'Identifiers', items: labelled(raw, IDENTIFIERS) },
    { title: 'Contacts', items: labelled(raw, CONTACTS) },
  ];
  const description = valuesOf(raw, 'description').join('\n\n');

  return {
    id: firstOf(raw, 'id', 'm_hash') ?? fallbackId,
    name,
    kind: [schema && sentence(schema), listName(topics)].filter(Boolean).join(' · '),
    flagged: true,
    status: status ? { label: sentence(status), active: /^(active|listed|wanted|current)$/i.test(status) } : undefined,
    detail: countries || nationalities.join(', ') || undefined,
    changed,
    description: description || (aliases.length ? `Also known as ${aliases.slice(0, 2).join(' and ')}.` : undefined),
    link: firstOf(raw, 'source_url'),
    facts: facts.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
    topics: topics.map(topicLabel),
    lists: lists.filter((list) => list.items.length > 0),
    summary: valuesOf(raw, 'summary', 'notes').join('\n\n') || undefined,
    raw,
  };
}

/** All of a search's records as one export: each record's facts, and the whole records for JSON. */
export function toListExport(
  query: string,
  entities: readonly Entity[],
  { title, groups = [], notes = [] }: { title: string; groups?: readonly { value: string; label: string }[]; notes?: string[] },
) {
  const counts = groups.flatMap(({ value, label }) => {
    const count = entities.filter(({ group }) => group === value).length;
    return count ? [[label, count]] : [];
  });
  return {
    raw: {
      searched_for: query,
      results: entities.length,
      ...Object.fromEntries(counts),
      ...(notes.length ? { note: notes.join(' ') } : {}),
      records: entities.map(({ raw }) => raw),
    } as RawEntity,
    list: {
      title,
      rows: entities.map(
        ({ name, facts, lists }): Record<string, string> => ({
          Name: name,
          ...Object.fromEntries(facts.map(({ label, value }) => [label, value])),
          ...Object.fromEntries(lists.map((item) => [item.title, item.items.map(({ value }) => value).join(', ')])),
        }),
      ),
    },
  };
}
