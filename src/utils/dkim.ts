/**
 * The DKIM Checker's requests and answers: a domain's mail records (DKIM selectors, DMARC, SPF), and an
 * email's headers. The web's `dkim-lookup` component, checked against the live server in December 2026.
 */
import { isDomain, normalizeDomain } from '@/utils/domain';

type Loose = Record<string, unknown>;
const asRecord = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const textOf = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');

export type CheckStatus = 'ok' | 'warning' | 'error';
export type RecordCheck = { status: CheckStatus; text: string };
export type Fact = { label: string; value: string };

/** What one selector's record says. */
export type SelectorCheck = {
  found: boolean;
  valid: boolean;
  /** "RSA 2048-bit". */
  key?: string;
  checks: RecordCheck[];
  warnings: string[];
  /** The record's full name: "google._domainkey.example.com". */
  query?: string;
  facts: Fact[];
  record?: string;
};

export type Selector = { name: string; firstSeen?: string; lastSeen?: string };

export type DomainReport = {
  checks: RecordCheck[];
  dmarc?: string;
  spf?: string;
  selectors: Selector[];
};

export type EmailCheck = { name: 'DKIM' | 'SPF' | 'DMARC'; status?: string; facts: Fact[] };
export type EmailHop = { from?: string; to?: string; time?: string; details: string };
export type EmailReport = { checks: EmailCheck[]; hops: EmailHop[] };

/** The domain in what was typed: a web address or an email address will do. */
export const toDomain = (input: string) => normalizeDomain(input.trim().split('@').pop() ?? '').replace(/:\d+$/, '');

/** The selector in what was typed: a whole record name ("google._domainkey.example.com") will do. */
export const toSelector = (input: string) => input.trim().replace(/\._domainkey.*$/i, '');

/** Why these can't be checked, before the server is asked. */
export function domainProblem(domain: string, selector: string): string | undefined {
  if (!isDomain(domain)) return 'Enter a domain, like example.com.';
  if (selector && !/^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/i.test(selector)) {
    return 'A selector has only letters, numbers, dots and hyphens.';
  }
  return undefined;
}

const MAIL_HEADER = /^(received|dkim-signature|authentication-results|arc-authentication-results|received-spf):/im;

/**
 * The headers in an email's source, or nothing when there are none to check. The server reads only these,
 * so the message itself is never sent. Mail apps can put a summary of their own before them.
 */
export const mailHeaders = (source: string): string =>
  source
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .find((block) => MAIL_HEADER.test(block))
    ?.trim() ?? '';

/** The result in an answer. Throws when there is none: that must never look like "nothing found". */
function resultOf(answer: unknown, isResult: (result: Loose) => boolean): Loose {
  const result = asRecord(asRecord(answer).result);
  if (!isResult(result)) throw new Error('The server’s answer couldn’t be read. Try again.');
  return result;
}

const readChecks = (value: unknown): RecordCheck[] =>
  asList(value).flatMap((item) => {
    const { status, response, test } = asRecord(item);
    const text = textOf(response) || textOf(test);
    return text ? [{ status: status === 'ok' || status === 'warning' ? status : 'error', text }] : [];
  });

/** A domain's DMARC and SPF, and its selectors: those the server found, or the one that was asked about. */
export function readDomain(answer: unknown): DomainReport {
  const result = resultOf(answer, ({ domain }) => Boolean(textOf(domain)));
  const seen = new Map(
    asList(result.selectors_detail).map((item) => {
      const { selector, first_seen: first, last_seen: last } = asRecord(item);
      return [textOf(selector), { firstSeen: textOf(first) || undefined, lastSeen: textOf(last) || undefined }];
    }),
  );
  const names = [...new Set([textOf(result.selector), ...asList(result.selectors).map(textOf)])].filter(Boolean);
  return {
    checks: readChecks(result.related),
    dmarc: textOf(asRecord(result.dmarc).raw_record) || undefined,
    spf: textOf(asRecord(result.spf).raw_record) || undefined,
    selectors: names.map((name) => ({ name, ...seen.get(name) })),
  };
}

/** "No such record" is an answer too, though the server marks it as an error. */
export const isSelectorAnswer = (answer: unknown) => typeof asRecord(asRecord(answer).result).found === 'boolean';

/** The record's fields without a row of their own: the public key is in the record itself. */
const OWN_FIELDS = ['v', 'k', 'p'];

/** "hash_algorithms (h)" → "Hash algorithms". */
function fieldLabel(key: string): string {
  const name = key.replace(/\s*\([^)]*\)$/, '').replace(/_/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function readSelector(answer: unknown): SelectorCheck {
  const result = resultOf(answer, ({ found }) => typeof found === 'boolean');
  const type = textOf(result.key_type).toUpperCase();
  const bits = textOf(result.key_size_bits);
  const found = result.found === true;
  const key = found && type ? [type, bits && `${bits}-bit`].filter(Boolean).join(' ') : '';
  const facts: Fact[] = [
    { label: 'Key', value: key },
    { label: 'Found in', value: !found ? '' : result.source === 'archive' ? 'Archive' : 'Live DNS' },
    ...Object.entries(asRecord(result.parsed_data))
      .filter(([key]) => !OWN_FIELDS.includes(/\((\w+)\)$/.exec(key)?.[1] ?? key))
      .map(([key, value]) => ({ label: fieldLabel(key), value: textOf(value) })),
  ];
  return {
    found,
    valid: result.is_valid === true,
    key: key || undefined,
    checks: readChecks(result.checks),
    warnings: asList(result.warnings).map(textOf).filter(Boolean),
    query: textOf(result.dns_query) || undefined,
    facts: facts.filter(({ value }) => value),
    record: textOf(result.raw_record) || undefined,
  };
}

/** "from a.example.org (…) by b.example.net with …; Mon, 28 Dec 2026 10:00:02 +0000". */
function readHop(details: string): EmailHop {
  const time = /;\s*([^;]+)$/.exec(details)?.[1].replace(/\s*\([^)]*\)\s*$/, '').trim();
  return {
    from: /^from\s+([^\s;]+)/i.exec(details)?.[1],
    to: /(?:^|\s)by\s+([^\s;]+)/i.exec(details)?.[1],
    time,
    details,
  };
}

/** What an email's headers say about it, and its route with the sender first. */
export function readEmail(answer: unknown): EmailReport {
  const result = resultOf(answer, (value) => ['dkim', 'spf', 'dmarc', 'hops'].some((key) => key in value));
  const check = (name: EmailCheck['name'], value: unknown, fields: [label: string, key: string][]): EmailCheck => {
    const record = asRecord(value);
    return {
      name,
      status: textOf(record.status) || undefined,
      facts: fields.map(([label, key]) => ({ label, value: textOf(record[key]) })).filter((fact) => fact.value),
    };
  };
  const hops = asList(result.hops)
    .map(asRecord)
    .filter(({ details }) => textOf(details))
    .sort((a, b) => Number(a.hop) - Number(b.hop));
  return {
    checks: [
      check('DKIM', result.dkim, [['Domain', 'domain'], ['Selector', 'selector']]),
      check('SPF', result.spf, [['Domain', 'domain'], ['Sent from', 'origin_ip']]),
      check('DMARC', result.dmarc, [['Domain', 'domain'], ['Record', 'record']]),
    ],
    hops: hops.map(({ details }) => readHop(textOf(details))),
  };
}

export type SelectorVerdict = { label: 'Valid' | 'Invalid' | 'Not found'; tone: 'good' | 'warning' | 'none' };

export function verdictOf({ found, valid }: SelectorCheck): SelectorVerdict {
  if (!found) return { label: 'Not found', tone: 'none' };
  return valid ? { label: 'Valid', tone: 'good' } : { label: 'Invalid', tone: 'warning' };
}

/** A domain's results as one flat record, for its exports. */
export function toDkimExport(
  domain: string,
  report: DomainReport,
  selectors: readonly { name: string; check?: SelectorCheck }[],
): Record<string, unknown> {
  return {
    domain,
    checks: report.checks.map(({ text }) => text),
    dmarc_record: report.dmarc,
    spf_record: report.spf,
    ...Object.fromEntries(
      selectors.map(({ name, check }) => [
        `selector_${name}`,
        check
          ? [verdictOf(check).label, check.key, ...check.warnings, check.record].filter(Boolean).join('\n')
          : 'Not checked',
      ]),
    ),
  };
}
