/**
 * The web app's IOC "Advanced Filter Builder" (`shared/partials/ioc-search` in the web app): rows
 * of field and value, each joined to the one above by And / Or, built into the field query the IOC
 * endpoint takes ("m_domain:okta.com && m_email:jon@okta.com"). Fields, validation and messages
 * follow the web; labels are in sentence case. The server searches named fields only: there is no
 * "all fields" any more, so plain text is searched in the field its type calls for (`toIocQuery`).
 */

export const IOC_FIELDS = [
  { tag: 'm_domain', label: 'Domain' },
  { tag: 'm_email', label: 'Email' },
  { tag: 'm_username', label: 'Username' },
  { tag: 'm_password', label: 'Password' },
  { tag: 'm_ip', label: 'IP address' },
  { tag: 'm_channel', label: 'Channel' },
  { tag: 'm_file', label: 'File name' },
  { tag: 'm_cookie', label: 'Cookies' },
  { tag: 'm_creditcard', label: 'Credit card' },
  { tag: 'm_fullbin', label: 'Full BIN' },
  { tag: 'm_phone', label: 'Phone number' },
] as const;

export type IocField = (typeof IOC_FIELDS)[number]['tag'];
export type IocOperator = '&&' | '||';

/** One row: joined to the row above by `operator` (ignored on the first row). */
export type IocBuilderRow = { id: string; operator: IocOperator; field: IocField; value: string };

/** The web's limit. */
export const MAX_BUILDER_ROWS = 8;
/** New rows start on Domain, as on the web. */
const DEFAULT_FIELD: IocField = 'm_domain';

let nextId = 0;
export const newBuilderRow = (operator: IocOperator = '&&'): IocBuilderRow => ({
  id: `row-${++nextId}`,
  operator,
  field: DEFAULT_FIELD,
  value: '',
});

export const fieldLabel = (field: IocField) => IOC_FIELDS.find((option) => option.tag === field)?.label ?? field;

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{1,63}$/;
const DOMAIN = /^(?!:\/\/)(?!\.)(?!.*\.\.)[a-zA-Z0-9.-]{1,253}\.[a-zA-Z]{2,63}$/;
const IPV4 =
  /^(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)$/;

/** Fields whose values must have a shape, and what to say when they don't. Others take any text. */
const CHECKS: Partial<Record<IocField, { pattern: RegExp; message: string }>> = {
  m_email: { pattern: EMAIL, message: 'Enter a valid email, like jon@example.com' },
  m_domain: { pattern: DOMAIN, message: 'Enter a valid domain, like example.com' },
  m_ip: { pattern: IPV4, message: 'Enter a valid IP address, like 192.168.0.1' },
  m_creditcard: { pattern: /^(?:\d{6}|\d{13,19})$/, message: 'Enter a 6-digit BIN or a 13 to 19-digit card number' },
  m_fullbin: { pattern: /^\d{13,19}$/, message: 'Enter a 13 to 19-digit card number' },
  m_cookie: { pattern: DOMAIN, message: 'Enter a valid cookie domain, like example.com' },
  m_phone: { pattern: /^\+?\d{7,15}$/, message: 'Enter a phone number of 7 to 15 digits' },
};

/** "http://", "www." and a trailing "/" come off values, as the web strips them. */
export const stripUrl = (value: string) =>
  value
    .replace(/\bhttps?:\/\//gi, '')
    .replace(/\bwww\./gi, '')
    .replace(/\/$/, '')
    .trim();

/** Fields whose values are numbers people type grouped, like "4111 1111 1111 1111" or "+1 (415) 555-0100". */
const GROUPED_NUMBERS = new Set<IocField>(['m_creditcard', 'm_fullbin', 'm_phone']);

/**
 * A row's value as checked and searched: URL parts stripped, and for card and phone numbers the
 * spaces, dashes, dots and brackets between digits taken out, so a number typed in groups is
 * accepted and searched as one.
 */
export function rowValue({ field, value }: Pick<IocBuilderRow, 'field' | 'value'>): string {
  const stripped = stripUrl(value);
  return GROUPED_NUMBERS.has(field)
    ? stripped.replace(/(?<=[\d+(])[\s().-]+(?=[\d(])/g, '').replace(/[()]/g, '')
    : stripped;
}

/** Several values in one row ("a.com || b.com"), split on && / || as the web does. */
const splitValues = (value: string) =>
  value
    .replace(/(?<!\|)\|(?!\|)/g, ' || ')
    .replace(/(?<!&)&(?!&)/g, ' && ')
    .split(/\s*(?:\|\||&&)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

/** Why a row's value can't be searched, or undefined when it can (an empty row is skipped, not wrong). */
export function rowError(row: IocBuilderRow): string | undefined {
  const value = rowValue(row);
  if (!value || row.field === 'm_channel') return undefined;
  if (/(&{3,}|\|{3,})|(&&\|\||\|\|&&)|^[&|]/.test(value)) return 'Use && or || between values';
  if (/\s/.test(value) && !/&&|\|\|/.test(value)) return 'Use && or || between values, not spaces';
  const check = CHECKS[row.field];
  if (!check) return undefined;
  const values = splitValues(value);
  return values.length > 0 && values.every((part) => check.pattern.test(part)) ? undefined : check.message;
}

/** The field query: filled rows, each joined to the filled row before it by that row's operator. */
export function buildIocQuery(rows: IocBuilderRow[]): string {
  return rows
    .map((row) => ({ ...row, value: rowValue(row) }))
    .filter((row) => row.value)
    .map((row, index) => `${index === 0 ? '' : ` ${row.operator} `}${row.field}:${row.value}`)
    .join('');
}

const KNOWN = new Set<string>(IOC_FIELDS.map((option) => option.tag));

/**
 * Rows read back from a field query, so the builder opens on the search in use. Only queries that
 * use field syntax for every term are read; anything else (plain text) gives no rows.
 */
export function parseIocQuery(query: string): IocBuilderRow[] {
  const text = query.trim();
  if (!/^m_[a-z_]+\s*:/i.test(text)) return [];
  const parts = text.split(/\s+(&&|\|\|)\s+(?=m_[a-z_]+\s*:)/);
  const rows: IocBuilderRow[] = [];
  let operator: IocOperator = '&&';
  for (const part of parts) {
    if (part === '&&' || part === '||') {
      operator = part;
      continue;
    }
    const match = /^(m_[a-z_]+)\s*:\s*(.*)$/i.exec(part.trim());
    if (!match || !KNOWN.has(match[1].toLowerCase())) return [];
    rows.push({ ...newBuilderRow(operator), field: match[1].toLowerCase() as IocField, value: match[2].trim() });
    if (rows.length > MAX_BUILDER_ROWS) return [];
  }
  return rows;
}

/** Whether any row has a value. */
export const hasBuilderValues = (rows: IocBuilderRow[]) => rows.some((row) => stripUrl(row.value) !== '');

/** The types a plain search can be, each with a tab: the field it is searched in. The Figma design's four first. */
export const IOC_KINDS = [
  { value: 'm_domain', label: 'Domain' },
  { value: 'm_email', label: 'Email' },
  { value: 'm_ip', label: 'IP' },
  { value: 'm_creditcard', label: 'Card' },
  { value: 'm_username', label: 'Username' },
  { value: 'm_phone', label: 'Phone' },
] as const satisfies readonly { value: IocField; label: string }[];

export type IocKind = (typeof IOC_KINDS)[number]['value'];

const FIELD_SYNTAX = /^m_[a-z_]+\s*:/i;
const OPERATORS = /\s*(\|\||&&)\s*/;

/** The host of an address: "cnn.com/news" and "cnn.com:443" → "cnn.com". */
const hostPart = (value: string) => value.split(/[/?#:]/)[0];

/**
 * What one value is, by the web's rules (an "@" is an email, then IP, phone, domain, else a username),
 * plus the card numbers the web leaves to its tab: 6 digits are a BIN, 13 to 19 a card.
 */
function detectKind(value: string): IocKind {
  if (value.includes('@')) return 'm_email';
  const host = hostPart(value);
  if (IPV4.test(host)) return 'm_ip';
  const number = value.replace(/[\s()-]/g, '');
  if (/^(?:\d{6}|\d{13,19})$/.test(number)) return 'm_creditcard';
  if (/^\+?\d{7,15}$/.test(number)) return 'm_phone';
  return DOMAIN.test(host) ? 'm_domain' : 'm_username';
}

/** One value as its field takes it: hosts without their path, numbers without the spaces they are typed with. */
function kindValue(value: string, kind: IocKind): string {
  if (kind === 'm_domain' || kind === 'm_ip') return hostPart(value) || value;
  return rowValue({ field: kind, value });
}

/** The value of a query that is a single field term ("m_domain:acme.com"), and its field. */
function singleTerm(query: string): { field: string; value: string } | undefined {
  const match = /^(m_[a-z_]+)\s*:\s*(.+)$/i.exec(query.trim());
  return match && !OPERATORS.test(match[2]) ? { field: match[1].toLowerCase(), value: match[2] } : undefined;
}

/** The type tab for a search: its first value's type. Null for a field query that fits no tab. */
export function iocKind(query: string): IocKind | null {
  const text = stripUrl(query);
  if (!text) return IOC_KINDS[0].value;
  if (!FIELD_SYNTAX.test(text)) return detectKind(text.split(OPERATORS).filter(Boolean)[0] ?? text);
  const field = singleTerm(text)?.field;
  return IOC_KINDS.find(({ value }) => value === (field === 'm_fullbin' ? 'm_creditcard' : field))?.value ?? null;
}

/** Each value of a plain query as a field term, keeping the && / || between them. */
function toTerms(text: string, kind?: IocKind): string {
  return text
    .split(OPERATORS)
    .filter(Boolean)
    .map((part) => {
      if (part === '&&' || part === '||') return part;
      const type = kind ?? detectKind(part);
      return `${type}:${kindValue(part, type)}`;
    })
    .join(' ');
}

/** A search in the field of a chosen type, whatever its values look like: "john.doe" → "m_username:john.doe". */
export const asIocKind = (query: string, kind: IocKind) =>
  toTerms(singleTerm(query)?.value ?? stripUrl(query), kind);

/**
 * The `ioc` the server is asked for: a field query as it is, plain text with each value in the field its
 * type calls for ("cnn.com" → "m_domain:cnn.com"). Full card numbers go to `m_fullbin`, as on the web.
 */
export function toIocQuery(query: string): string {
  const text = stripUrl(query);
  return (FIELD_SYNTAX.test(text) ? text : toTerms(text)).replace(
    /m_creditcard:(?=\d{13,19}(?:\s|$))/gi,
    'm_fullbin:',
  );
}

/** A search as the user would write it, for messages: a single field term without its field. */
export const queryLabel = (query: string) => singleTerm(query)?.value ?? query;
