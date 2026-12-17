/**
 * Turns the server's search results, whose fields differ by section, into what the cards show,
 * laid out as the web app's cards are: tag pills on top, a body shaped by the kind of record, and a
 * footer of labelled facts ("Published on", "Network", "Status"). Only short text is kept: some
 * records carry whole posts and comment threads.
 *
 * Each kind follows the web app's card for that section (pages/intel-panel/dashboard-results,
 * dashboard-consolidated/defacement-results and credentials in OrionIntelligence-web), cut down to
 * what reads on a phone.
 */
import type { RawSearchResult, SearchSectionKey } from '@/types/search';

export type SearchResult = {
  /** Stable within a section: the record's hash when it has one. */
  id: string;
  /** The id that opens the record's full report: `m_hash` (APT and malware records fall back to their file hashes). */
  reportId?: string;
  /**
   * The report type to fetch (`GET /api/search/<type>/<id>`), as the web picks it: per section, and
   * per record in Actors & Malware, which mixes APT, malware and defacement records (`rank_index`).
   */
  reportType?: string;
  section: SearchSectionKey;
  /** Who or what it came from: sender, channel, feed, company or domain. */
  source?: string;
  /** Pills at the top of the card: content types, or the index a threat came from. */
  tags: string[];
  date?: Date;
  /** A link to the source, for copying. */
  url?: string;
  /** Found on Tor or I2P rather than the open web. */
  darknet: boolean;
  /** The card's footer: labelled facts, e.g. "Published on" and "Network". */
  meta: Field[];
  body: ResultBody;
};

/** A labelled value on a card. */
export type Field = { label: string; value: string };

/** How serious an exploit's source rates it, for the colour of its dot. */
export type Severity = 'high' | 'medium' | 'low';

/** One group of a record's fields ("Email", "IP"), as the web's "Metadata Telemetry Array" tabs. */
export type RecordGroup = {
  key: string;
  label: string;
  values: string[];
  /** Passwords: hidden until the user asks to see one. */
  secret: boolean;
};

/** What the card shows between its pills and its footer, by the kind of record. */
export type ResultBody =
  /**
   * IOC Threats: one shape for every index, as the web's expanded threat row: title, domain,
   * description, then every other list field of the record in groups.
   */
  | { kind: 'threat'; title: string; domain?: string; description?: string; groups: RecordGroup[] }
  /** A report, page or listing with a title (leaks, markets, news, tracking, APT, generic). */
  | { kind: 'report'; title: string; snippet?: string; /** The page's address, under the text. */ address?: string }
  /** IP Threat Report (Compromise Monitoring): the web app's rows for a reported address. */
  | {
      kind: 'compromise';
      /** e.g. "Malware URL". */
      threat?: string;
      malicious: boolean;
      /** URL, Team, Attacker, IP(s), Web Server: those the feed names. */
      fields: Field[];
    }
  /** Social: a post under its author's name. */
  | {
      kind: 'post';
      author: string;
      title?: string;
      snippet?: string;
      /** The post is code (a paste, a leak sample) rather than prose. */
      code: boolean;
      hashtags: string[];
      /** Addresses embedded in the post ("Embedded URL"). */
      links: string[];
    }
  /** Chat (Telegram and the like): a message under its channel's name. */
  | { kind: 'message'; channel: string; summary?: string; snippet?: string; files: string[]; links: string[] }
  /** Exploits: a vulnerability write-up or PoC. */
  | {
      kind: 'exploit';
      title: string;
      risk?: string;
      severity?: Severity;
      /** The source's name and site, those known. */
      origin?: string;
      /** CVE ids first, then CWE ids. */
      ids: string[];
      target?: string;
      /** Files, links and code samples attached to it. */
      evidence: number;
      poc: boolean;
    }
  /** Stealer logs (IOC search): a leaked login. */
  | { kind: 'credential'; credential: Credential };

/** What kind of stealer record it is, as the web's expanded row names it. */
export type CredentialKind = 'login' | 'bin' | 'card' | 'session';

/**
 * What the web's confidence score is made of, worked out once per record; the search adds to it on
 * the card (`confidenceScore`).
 */
export type Confidence = {
  /** The record's own score (else 50), plus its recency and its number of domains. */
  base: number;
  /** Its values a search term may be found in, lower case. */
  values: string[];
  /** Its domains, lower case. */
  domains: string[];
};

export type Credential = {
  kind: CredentialKind;
  /** The sites the login was saved for (or the IPs, when the log names no site). */
  domains: string[];
  /** The email, username, phone or other identifier. */
  login?: string;
  password?: string;
  /** The infected machine's IP, when it isn't already shown as the site. */
  ip?: string;
  /** Card or session facts; for a record with no login, site, IP or password, its first few fields. */
  facts: Field[];
  /** Every other field, grouped, as the web's "Metadata Telemetry Array". */
  groups: RecordGroup[];
  /** The log line as found. Holds the password: the card masks it until one is shown. */
  raw?: string;
  confidence: Confidence;
};

const SNIPPET_LENGTH = 220;
const TITLE_LENGTH = 160;

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.replace(/\s+/g, ' ').trim() : undefined;

/**
 * Some feeds read UTF-8 as Latin-1, so "itm4n’s" arrives as "itm4nâ" and two invisible control
 * characters. Only runs holding such a control character are put back: real text never has one.
 */
export const repaired = (value: string): string =>
  value.replace(/[\u00c2-\u00f4][\u0080-\u00bf]{1,3}/g, (run) => {
    if (!/[\u0080-\u009f]/.test(run)) return run;
    try {
      return decodeURIComponent([...run].map((char) => `%${char.charCodeAt(0).toString(16)}`).join(''));
    } catch {
      return run;
    }
  });

/** Text written for people (titles, content): search highlights (`<em>`) and other markup removed. */
const prose = (value: unknown): string | undefined =>
  text(typeof value === 'string' ? repaired(value.replace(/<[^>]*>/g, '')) : value);

/** A list of strings; a single string counts as a list of one (some sections send either). */
const list = (value: unknown): string[] => {
  if (typeof value === 'string') return value.trim() ? [value.trim()] : [];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : [];
};

/** Several lists merged, without repeats (case ignored). */
const unique = (...lists: string[][]): string[] => {
  const seen = new Set<string>();
  return lists.flat().filter((item) => {
    const key = item.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const clip = (value: string, length: number) => (value.length > length ? `${value.slice(0, length - 1)}…` : value);

const humanize = (tag: string) => tag.replace(/_/g, ' ');

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const defined = <T>(items: (T | undefined | false)[]): T[] =>
  items.filter((item): item is T => item !== undefined && item !== false);

const NETWORKS: Record<string, string> = { onion: 'Tor', tor: 'Tor', clearnet: 'Clearnet', i2p: 'I2P' };
const DARKNETS = new Set(['onion', 'tor', 'i2p']);

/** A URL without its scheme, for showing as an address. */
const displayUrl = (url: string) => url.replace(/^[a-z]+:\/\//i, '').replace(/\/$/, '');

/** "2026-12-07" is read as that day where the user is; full timestamps as given. */
function parseDate(value: unknown): Date | undefined {
  const raw = text(value);
  if (!raw) return undefined;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** "Dec 7, 2026", as the web app's cards write dates. */
export const formatDate = (date: Date) =>
  date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** "123456" → "123K", "1500000" → "1.5M". Counts arrive as strings of digits. */
function compact(value: unknown): string | undefined {
  const count = Number(typeof value === 'string' ? value.replace(/,/g, '') : value);
  if (!Number.isFinite(count) || count <= 0) return undefined;
  const short = (n: number, unit: string) => `${n >= 100 ? Math.round(n) : Number(n.toFixed(1))}${unit}`;
  if (count >= 1e6) return short(count / 1e6, 'M');
  if (count >= 1e3) return short(count / 1e3, 'K');
  return String(Math.round(count));
}

/** A footer fact, or nothing when its value is missing. */
const fact = (label: string, value: string | undefined): Field | undefined => (value ? { label, value } : undefined);

/** The web app's Status: published in the last six months is Recent, in the last year Tracked, else Archive. */
function status(date: Date | undefined, today = new Date()): string | undefined {
  if (!date) return undefined;
  const days = (today.getTime() - date.getTime()) / 86_400_000;
  return days <= 183 ? 'Recent' : days <= 365 ? 'Tracked' : 'Archive';
}

/**
 * Scraped text often joins its parts with " - " (the web app breaks lines there): the first few
 * parts, one per line.
 */
function lines(content: string, length: number): string {
  const parts = clip(content, length).split(' - ');
  return parts.length > 1 ? parts.slice(0, 5).join('\n') : parts[0];
}

/** What every kind shares: its id, where it was found, the date, the content-type pills. */
/** Actors & Malware holds three kinds of record; the web tells them apart by `rank_index`. */
type AptKind = 'apt' | 'malware' | 'defacement';
function aptKind(raw: RawSearchResult, section: SearchSectionKey): AptKind {
  const index = text(raw.rank_index);
  if (index === 'defacement_model') return 'defacement';
  return index === 'malware_model' || section === 'malware_model' ? 'malware' : 'apt';
}

const isAptSection = (section: SearchSectionKey) => section === 'apt_model' || section === 'malware_model';

/**
 * The web's `CONSOLIDATED_SEARCH_TYPE` per section; in Actors & Malware each record's own kind
 * (a defacement record there opens the defacement report).
 */
const SECTION_REPORT_TYPES: Partial<Record<SearchSectionKey, string>> = {
  leak_model: 'breach',
  tracking_model: 'breach',
  news_model: 'breach',
  generic_model: 'strategic',
  market_model: 'marketplace',
  exploit_model: 'exploit',
  defacement_model: 'defacement',
  social_model: 'social',
  chat_model: 'chat',
};

function base(raw: RawSearchResult, section: SearchSectionKey, index: number) {
  const network = text(raw.m_network)?.toLowerCase();
  const apt = isAptSection(section);
  return {
    id: text(raw.m_hash) ?? text(raw._id) ?? `${section}-${index}`,
    // The web's APT card reads the id from the file hashes when there is no m_hash.
    reportId: apt
      ? (text(raw.m_hash) ?? text(raw._id) ?? text(raw.m_sha256_hash) ?? text(raw.m_sha1_hash) ?? text(raw.m_md5_hash))
      : text(raw.m_hash),
    reportType: apt ? aptKind(raw, section) : SECTION_REPORT_TYPES[section],
    section,
    network: network ? (NETWORKS[network] ?? network) : undefined,
    darknet: network ? DARKNETS.has(network) : false,
    tags: list(raw.m_content_type).map(humanize),
    date:
      parseDate(raw.m_message_date) ??
      parseDate(raw.m_date) ??
      parseDate(raw.m_update_date) ??
      parseDate(raw.m_creation_date),
  };
}

/**
 * IP Threat Report: the threat type and date, then the rows the web app shows (URL, Team,
 * Attacker, IP(s), Web Server), keeping only those the feed filled in.
 */
function toCompromiseResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const url = text(raw.m_url) ?? text(raw.m_content);
  const threats = list(raw.m_ioc_type);
  const ips = list(raw.m_ip);
  return {
    ...shared,
    // The threat type is in the body.
    tags: [],
    // The feed (e.g. "abuse.ch URLhaus"); m_base_url is the feed's own page, not the site.
    source: text(raw.m_team),
    url,
    meta: [],
    body: {
      kind: 'compromise',
      threat: threats[0] ? capitalize(humanize(threats[0])).replace(/\burl\b/i, 'URL') : undefined,
      malicious: threats.some((type) => /malware|phish|c2|botnet/i.test(type)),
      fields: defined<Field>([
        fact('URL', url ? displayUrl(url) : undefined),
        fact('Team', text(raw.m_team)),
        fact('Attacker', list(raw.m_attacker).join(', ') || undefined),
        fact(ips.length > 1 ? 'IPs' : 'IP', ips.join(', ') || undefined),
        fact('Web Server', list(raw.m_web_server).join(', ') || undefined),
      ]),
    },
  };
}

/** Social: content-type pills, the author, the post's text and embedded links, then its date and comments. */
function toPostResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const author =
    text(raw.m_sender_name)?.replace(/^@/, '') ?? text(raw.m_group_name) ?? prose(raw.m_title) ?? 'Unknown author';
  const content = prose(raw.m_content);
  const ownTitle = prose(raw.m_title);
  // Some posts are titled with the account or group name, which the card already shows.
  const title = ownTitle && ownTitle.toLowerCase() !== author.toLowerCase() ? ownTitle : undefined;
  const code = list(raw.m_content_type).some((type) => /code/i.test(type)) || text(raw.m_code_snippet) !== undefined;
  const comments = compact(raw.m_post_comments_count ?? raw.m_comment_count);
  return {
    ...shared,
    // The web app shows "unknown" when a post has no content type.
    tags: shared.tags.length ? shared.tags : ['unknown'],
    source: author,
    url: text(raw.m_message_sharable_link) ?? text(raw.m_url) ?? text(raw.m_channel_url),
    meta: defined<Field>([
      fact('Message Date', shared.date ? formatDate(shared.date) : 'Not available'),
      fact('Views', compact(raw.m_post_views ?? raw.m_views)),
      fact('Comments', comments),
    ]),
    body: {
      kind: 'post',
      author,
      title: title ? clip(title, TITLE_LENGTH) : undefined,
      snippet:
        content && content !== title
          ? code
            ? clip(content, SNIPPET_LENGTH)
            : lines(content, SNIPPET_LENGTH)
          : undefined,
      code,
      hashtags: list(raw.m_hashtags ?? raw.m_post_tags).slice(0, 3),
      links: list(raw.m_weblink).slice(0, 3),
    },
  };
}

/**
 * Chat: the channel's name, the AI summary when the server made one, attached files, the message
 * (its caption, the media's caption or the raw text, in the web app's order), then date and views.
 */
function toMessageResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const summary = prose(list(raw.m_summary)[0]);
  const message = [raw.m_caption, raw.m_media_caption, raw.m_content]
    .map(prose)
    .find((value) => value !== undefined && value.length > 5);
  const channel = text(raw.m_channel_name) ?? text(raw.m_sender_name) ?? 'Untitled';
  return {
    ...shared,
    // The web app's chat cards carry no pills.
    tags: [],
    source: channel,
    url: text(raw.m_message_sharable_link),
    meta: defined<Field>([
      fact('Message Date', shared.date ? formatDate(shared.date) : 'Not available'),
      fact('Views', compact(raw.m_views)),
    ]),
    body: {
      kind: 'message',
      channel,
      summary: summary && summary.length > 5 ? clip(summary, SNIPPET_LENGTH) : undefined,
      snippet: message ? lines(message, SNIPPET_LENGTH) : undefined,
      files: list(raw.m_file_name).map((file) => file.split(/[\\/]/).pop() ?? file),
      links: list(raw.m_weblink).slice(0, 3),
    },
  };
}

function severity(risk: string): Severity {
  if (/critical|high|severe/i.test(risk)) return 'high';
  if (/medium|moderate/i.test(risk)) return 'medium';
  return 'low';
}

/** A field's first value that says something: feeds send "Unknown" for what they don't know. */
const known = (value: unknown): string | undefined =>
  list(value).find((item) => !/^(unknown|n\/a|none|-)$/i.test(item.trim()));

/** Exploits: risk and date, the title, source and site, CVE/CWE ids, then target, evidence and PoC. */
function toExploitResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const risk = known(raw.m_risk);
  const url = text(raw.m_url) ?? text(raw.m_message_sharable_link) ?? list(raw.m_weblink)[0];
  const source = prose(known(raw.m_name) ?? known(raw.m_sender_name));
  const code = list(raw.m_code_snippet).length > 0;
  return {
    ...shared,
    tags: [],
    source,
    url,
    meta: [],
    body: {
      kind: 'exploit',
      title: clip(prose(raw.m_title) ?? 'Untitled exploit', TITLE_LENGTH),
      risk: risk && capitalize(risk),
      severity: risk ? severity(risk) : undefined,
      // The site alone: the link button copies the whole address.
      origin: [source, url ? displayUrl(url).split('/')[0] : undefined].filter(Boolean).join(' · ') || undefined,
      ids: [...list(raw.m_cve).slice(0, 4), ...list(raw.m_cwe).slice(0, 3)],
      // Not the CVE, the web's last resort: it is among the ids already.
      target: known(raw.m_product) ?? known(raw.m_platform) ?? known(raw.m_vulnerability),
      evidence: list(raw.m_file_name).length + list(raw.m_weblink).length + (code ? 1 : 0),
      poc: code,
    },
  };
}

/** The record's first value of a field, as text. */
const first = (raw: RawSearchResult, ...keys: string[]): string | undefined =>
  keys.map((key) => values(raw[key])[0]).find(Boolean);

/** A yes/no field: `true`/`false` in words, anything else as sent. */
function yesNo(value: unknown, yes: string, no: string): string | undefined {
  if (value === true) return yes;
  if (value === false) return no;
  return values(value)[0];
}

/** The web's card facts for a BIN or full-card record, those present. */
function cardFacts(raw: RawSearchResult, cards: string[]): Field[] {
  const number = cards[0];
  const digits = number?.replace(/\D/g, '').slice(0, 6);
  return defined<Field>([
    fact('Card number', number),
    fact('BIN', first(raw, 'bin') ?? (digits?.length === 6 ? digits : undefined)),
    fact('Cards', cards.length > 1 ? String(cards.length) : undefined),
    fact('Scheme', first(raw, 'Scheme', 'scheme')),
    fact('Type', first(raw, 'Type', 'card_type')),
    fact('Tier', first(raw, 'Tier', 'tier')),
    fact('Issuer', first(raw, 'Issuer', 'issuer')),
    fact('Country', first(raw, 'Country', 'country')),
    fact('Luhn', yesNo(raw.Luhn ?? raw.luhn, 'Valid', 'Invalid')),
    fact('Website', first(raw, 'Website', 'website')),
  ]);
}
const CARD_KEYS = [
  'credit_card',
  'pan',
  'bin',
  'Scheme',
  'scheme',
  'Type',
  'card_type',
  'Tier',
  'tier',
  'Issuer',
  'issuer',
  'Country',
  'country',
  'Luhn',
  'luhn',
  'Website',
  'website',
];

/** The web's facts for a hijacked session ("session_compromise"), those present. */
function sessionFacts(raw: RawSearchResult): Field[] {
  return defined<Field>([
    fact('Platform', first(raw, 'platform')),
    fact('Service domain', first(raw, 'service_domain')),
    fact('Identifier', first(raw, 'identifier', 'handle', 'account_id')),
    fact('Identifier type', first(raw, 'id_type')),
    fact('Auth cookies', values(raw.auth_cookie_names).join(', ') || undefined),
    fact('Cookies', first(raw, 'cookie_count')),
    fact('Live session', yesNo(raw.live, 'Yes', 'No')),
    fact('Expires', first(raw, 'expires_at')),
    fact('Country', first(raw, 'country')),
  ]);
}
const SESSION_KEYS = [
  'platform',
  'service_domain',
  'identifier',
  'handle',
  'account_id',
  'id_type',
  'auth_cookie_names',
  'cookie_count',
  'live',
  'expires_at',
  'country',
];

/** For a record with nothing else to show: its first four fields, in the web's order. */
const FALLBACK_FIRST = [
  'platform',
  'service_domain',
  'identifier',
  'auth_cookie_names',
  'email',
  'username',
  'user',
  'phone',
  'phone_number',
  'bin',
  'card_type',
  'name',
  'address',
  'extra',
];
const FALLBACK_SKIPPED = new Set([
  '_id',
  'raw',
  'type',
  'file_type',
  'fileType',
  'date',
  'channel',
  'm_channel',
  'source_channel',
  'm_source_channel',
  'mapping',
  'delimiter',
  'file',
  'file_name',
  'filename',
  'dismissed',
  'dismiss_id',
  'm_sub_host',
  'artifact_fp',
  'slot_fp',
  'victim_id_fp',
]);
function fallbackFacts(raw: RawSearchResult): Field[] {
  const rank = (key: string) => {
    const at = FALLBACK_FIRST.indexOf(key.toLowerCase());
    return at === -1 ? FALLBACK_FIRST.length : at;
  };
  return Object.keys(raw)
    .filter((key) => !FALLBACK_SKIPPED.has(key) && !/hash|index/i.test(key))
    .map((key) => ({ key, label: fieldLabel(key), value: values(raw[key]).join(', ') }))
    .filter((field) => field.value)
    .sort((a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label))
    .slice(0, 4)
    .map(({ label, value }) => ({ label, value: clip(value, VALUE_LENGTH) }));
}

/** Fields the web leaves out of a stealer record's groups: shown elsewhere, or bookkeeping. */
const STEALER_SKIPPED = [
  '_id',
  'raw',
  'type',
  'file_type',
  'date',
  'fileType',
  'channel',
  'm_channel',
  'm_sub_host',
  'source_channel',
  'm_source_channel',
  'ip',
  'password',
  'hash',
  'index',
  'mapping',
  'delimiter',
  'domain',
  'source_domain',
  'dismissed',
  'dismiss_id',
];

/** A group of values, or nothing when it has none. */
function recordGroup(key: string, label: string, found: string[]): RecordGroup | undefined {
  const shown = unique(found)
    .slice(0, GROUP_VALUES)
    .map((value) => clip(value, VALUE_LENGTH));
  return shown.length ? { key, label, values: shown, secret: /password/i.test(key) } : undefined;
}

/**
 * The web's telemetry groups for a stealer record: emails, domains (with the source domains), IPs
 * and passwords first when there are several, then every other field by name.
 */
function stealerGroups(raw: RawSearchResult, kind: CredentialKind): RecordGroup[] {
  const skipped = new Set(STEALER_SKIPPED);
  if (kind === 'bin' || kind === 'card') CARD_KEYS.forEach((key) => skipped.add(key));
  if (kind === 'session') SESSION_KEYS.forEach((key) => skipped.add(key));
  const emails = values(raw.email);
  const sources = values(raw.source_domain);
  const ips = values(raw.ip);
  const passwords = values(raw.password);
  const core =
    kind === 'login' || kind === 'session'
      ? defined(
          [
            emails.length > 1 && recordGroup('email', 'Email', emails),
            recordGroup('domain', sources.length ? 'Domain / Source domain' : 'Domain', [
              ...values(raw.domain),
              ...sources,
            ]),
            ips.length > 1 && recordGroup('ip', 'IP', ips),
            passwords.length > 1 && recordGroup('password', 'Password', passwords),
          ].map((group) => group || undefined),
        )
      : [];
  const taken = new Set(core.map((group) => group.key));
  const rest = defined(
    Object.keys(raw)
      .filter((key) => !skipped.has(key) && !taken.has(key) && !/hash|index/i.test(key))
      .map((key) => recordGroup(key, fieldLabel(key), values(raw[key]))),
  ).sort((a, b) => a.label.localeCompare(b.label));
  return [...core, ...rest];
}

/** A host for the confidence score: scheme, login, path and port taken off; IPs don't count. */
function scoreDomain(value: string): string {
  const host = value
    .toLowerCase()
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^[^@/\s]+@/, '')
    .split(/[/?#]/)[0]
    .split(':')[0]
    .replace(/^\.+|\.+$/g, '')
    .replace(/^www\./, '');
  return host.includes('.') && !/\s/.test(host) && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host) ? host : '';
}

/** The parts of the web's confidence score that don't depend on the search. */
function confidenceOf(raw: RawSearchResult, today = Date.now()): Confidence {
  const domains = unique([...values(raw.domain), ...values(raw.source_domain)].map(scoreDomain).filter(Boolean));
  const keys = [
    'email',
    'username',
    'user',
    'domain',
    'source_domain',
    'raw',
    'url',
    'ip',
    'bin',
    'card_type',
    'channel',
    'file',
    'timestamp',
    'date',
  ];
  const searchable = unique(
    [...domains, ...keys.flatMap((key) => values(raw[key]))].map((value) =>
      value.toLowerCase().replace(/\s+/g, ' ').trim(),
    ),
  ).filter((value) => value.length >= 3);
  const own = ['confidence', 'confidence_score', 'score', 'rank_score', 'relevance_score', 'm_score']
    .map((key) => Number(values(raw[key])[0]))
    .find((score) => Number.isFinite(score) && score > 0);
  let base = own ? (own <= 1 ? own * 100 : own) : 50;
  const dated = ['date', 'm_date', 'm_update_date', 'timestamp', 'created_at', 'updated_at', 'time', 'year']
    .map((key) => values(raw[key])[0])
    .find(Boolean);
  const when = dated ? new Date(dated).getTime() : NaN;
  if (!Number.isNaN(when)) {
    const days = (today - when) / 86_400_000;
    base += days <= 30 ? 12 : days <= 180 ? 8 : days <= 365 ? 5 : 0;
  }
  if (domains.length > 1) base += 8;
  return { base, values: searchable, domains };
}

/**
 * The web's confidence score, 0 to 100: the record's base, plus 18 when a search term is in one of
 * its values and 15 when the search names one of its domains.
 */
export function confidenceScore(confidence: Confidence, terms: readonly string[]): number {
  const words = terms.flatMap((term) => term.split(/[\s,;]+/)).filter((word) => word.length >= 3);
  let score = confidence.base;
  if (words.some((word) => confidence.values.some((value) => value.includes(word) || word.includes(value))))
    score += 18;
  if (
    words.some((word) => {
      const host = scoreDomain(word) || word;
      return host.length >= 3 && confidence.domains.some((domain) => domain.includes(host) || host.includes(domain));
    })
  )
    score += 15;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** A raw log line is cut here: some hold whole files. */
const RAW_LENGTH = 2000;

/**
 * A stealer record as the web's expanded row: its kind (login, card BIN, full card, session); the
 * sites first (`service_domain`, `domain`, `source_domain`, `domains`, else the IPs), then the
 * identifier (email, username, phone, other identifier), the password and IP; card or session
 * facts; every other field in groups; the raw line.
 */
function toCredential(raw: RawSearchResult): Credential {
  const type = text(raw.type)?.toLowerCase();
  const cards = values(raw.credit_card ?? raw.pan);
  const kind: CredentialKind =
    type === 'session_compromise'
      ? 'session'
      : cards.length
        ? 'card'
        : type === 'bin' || type === 'fullbin'
          ? 'bin'
          : 'login';
  const host = text(raw.m_sub_host);
  const ips = unique(list(raw.ipv4), list(raw.ip));
  const named = unique(list(raw.service_domain), list(raw.domain), list(raw.source_domain), list(raw.domains));
  const domains = named.length ? named : host && host !== '/' ? [host] : ips;
  const line = typeof raw.raw === 'string' && raw.raw.trim() ? raw.raw.trim() : undefined;
  // The raw line is usually "login:password"; its first part stands in when no login was extracted.
  const login =
    list(raw.email)[0] ??
    list(raw.username)[0] ??
    list(raw.phone)[0] ??
    list(raw.identifier)[0] ??
    (kind === 'login' ? text(line)?.split(':')[0] : undefined);
  const password = text(raw.password);
  const ip = ips.find((value) => !domains.includes(value));
  const facts =
    kind === 'session'
      ? sessionFacts(raw)
      : kind === 'login'
        ? login || domains.length || password || ip
          ? []
          : fallbackFacts(raw)
        : cardFacts(raw, cards);
  return {
    kind,
    domains,
    login,
    password,
    ip,
    facts,
    groups: stealerGroups(raw, kind),
    raw: line ? clip(line, RAW_LENGTH) : undefined,
    confidence: confidenceOf(raw),
  };
}

/** The web's subtitle for each kind of stealer record, shown as the card's pill. */
const CREDENTIAL_TAGS: Record<CredentialKind, string> = {
  login: 'Recovered login',
  bin: 'Card BIN',
  card: 'Full card',
  session: 'Session',
};

/** A stealer record: the pill and date on top, the login, then the groups and the raw line, as the web's IOC row. */
function toStealerResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const credential = toCredential(raw);
  const date = parseDate(raw.date);
  const fileType = first(raw, 'type', 'file_type', 'fileType');
  return {
    id: text(raw.hash) ?? text(raw.m_hash) ?? `${section}-${index}`,
    section,
    source: text(raw.channel),
    darknet: false,
    tags: [CREDENTIAL_TAGS[credential.kind]],
    date,
    url: text(raw.url),
    meta: defined<Field>([
      fact('Channel', first(raw, 'channel', 'm_channel', 'source_channel', 'm_source_channel')),
      fact('File type', fileType && credential.kind === 'login' ? fileType : undefined),
    ]),
    body: { kind: 'credential', credential },
  };
}

/** Pills for sections whose records carry no content type, as the web app shows them. */
const SECTION_TAGS: Partial<Record<SearchSectionKey, string>> = { apt_model: 'APT', malware_model: 'Malware Bazaar' };

const APT_KIND_LABELS: Record<AptKind, string> = {
  apt: 'APT',
  malware: 'Malware',
  defacement: 'Compromise Monitoring',
};

/**
 * An Actors & Malware record, as the web's APT card (`dashboard-result-apt`): the kind and date,
 * the title, "source / identity", the tags (family, country, platform, aliases; file type and
 * signature for malware), then Identity, References and Artifacts.
 */
function toAptResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const kind = aptKind(raw, section);
  const first = (...values: unknown[]) => values.map((value) => list(value)[0]).find(Boolean);
  const title =
    first(raw.m_title, raw.m_team, raw.m_attacker, raw.m_family, raw.m_signature, raw.m_file_name, raw.m_url) ??
    'Untitled intel';
  const source = first(raw.m_reporter, raw.m_source_url, raw.m_url, raw.m_base_url);
  const identity =
    kind === 'defacement'
      ? first(raw.m_attacker, raw.m_team, raw.m_url, raw.m_base_url)
      : kind === 'malware'
        ? first(raw.m_sha256_hash, raw.m_sha1_hash, raw.m_md5_hash, raw.m_signature, raw.m_file_name)
        : first(raw.m_family, raw.m_aliases, raw.m_country);
  const tagFields =
    kind === 'defacement'
      ? [raw.m_ioc_type, raw.m_web_server, raw.m_country, raw.m_platform, raw.m_ip]
      : kind === 'malware'
        ? [raw.m_file_type, raw.m_file_type_mime, raw.m_platform, raw.m_signature, raw.m_tags]
        : [raw.m_family, raw.m_country, raw.m_origin_country, raw.m_platform, raw.m_aliases];
  const tags = unique(...tagFields.map(list)).slice(0, 5);
  const references = list(raw.m_references).length + (text(raw.m_sha256_hash) ? 1 : 0);
  const artifacts =
    [
      raw.m_sha256_hash,
      raw.m_sha1_hash,
      raw.m_md5_hash,
      raw.m_file_name,
      raw.m_file_type,
      raw.m_signature,
      raw.m_url,
      raw.m_base_url,
    ].filter((value) => text(value)).length + list(raw.m_ip).length;
  const date =
    parseDate(raw.m_date) ??
    parseDate(raw.m_first_seen) ??
    parseDate(raw.m_last_seen) ??
    parseDate(raw.m_update_date) ??
    parseDate(raw.m_creation_date);
  const content = prose(raw.m_important_content) ?? prose(raw.m_content) ?? prose(raw.m_description);
  return {
    ...shared,
    date,
    tags: [APT_KIND_LABELS[kind], ...(tags.length ? tags : ['Unclassified intel'])],
    source,
    url: text(raw.m_url) ?? text(raw.m_source_url) ?? text(raw.m_base_url),
    meta: defined<Field>([
      fact('Identity', identity ?? '-'),
      fact('References', String(references)),
      fact('Artifacts', String(artifacts)),
    ]),
    body: {
      kind: 'report',
      title: clip(title, TITLE_LENGTH),
      snippet: content && content !== title ? clip(content, SNIPPET_LENGTH) : undefined,
      address: source ? displayUrl(source) : undefined,
    },
  };
}

/**
 * Every other section, as the web app's general card: content-type pills, the title, the matching
 * extract, the address, then Published on (or First seen), Network and Status.
 */
function toReportResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const url = text(raw.m_url) ?? text(raw.m_source_url) ?? text(raw.m_base_url);
  // The web app prefers the extract that matched the search over the page's whole text.
  const content = prose(raw.m_important_content) ?? prose(raw.m_content);
  const title = prose(raw.m_title) ?? 'Title not available';
  const published = parseDate(raw.m_date);
  const firstSeen = published ? undefined : parseDate(raw.m_creation_date);
  const sectionTag = SECTION_TAGS[section];
  // The web dates General Intelligence pages by their last crawl, and shows the crawler's status.
  const generic = section === 'generic_model';
  const crawled = generic ? parseDate(raw.m_last_crawled_at) : undefined;
  return {
    ...shared,
    tags: shared.tags.length ? shared.tags : sectionTag ? [sectionTag] : [],
    source: text(raw.m_sender_name) ?? text(raw.m_team) ?? text(raw.m_company_name) ?? list(raw.m_domain)[0],
    url,
    meta: defined<Field>([
      generic
        ? fact('Last checked', crawled ? formatDate(crawled) : '-')
        : firstSeen
          ? fact('First Seen', formatDate(firstSeen))
          : fact('Published on', published ? formatDate(published) : '-'),
      fact('Network', shared.network ?? list(raw.m_platform)[0] ?? '-'),
      fact('Status', generic ? capitalize(text(raw.m_crawl_status) ?? 'inactive') : status(published)),
    ]),
    body: {
      kind: 'report',
      title: clip(title, TITLE_LENGTH),
      snippet: content && content !== title ? clip(content, SNIPPET_LENGTH) : undefined,
      address: url ? displayUrl(url) : undefined,
    },
  };
}

/** "defacement_model" → "Defacement", as the web app's Source Index column labels it. */
function indexLabel(value: unknown): string | undefined {
  const raw = list(value)[0];
  if (!raw) return undefined;
  const cleaned = raw
    .replace(/^m[_\s-]+/i, '')
    .replace(/[_\s-]*model$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return cleaned ? cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase()) : undefined;
}

/** The host of an address, an email's domain, or a bare domain; "www." dropped (the web's `extractDomain`). */
function hostOf(value: string): string | undefined {
  let raw = value.trim().replace(/^['"]|['"]$/g, '');
  if (!raw || raw === '-') return undefined;
  if (raw.includes('@') && !raw.includes('/')) raw = raw.split('@').pop() ?? raw;
  try {
    const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`).hostname;
    return host.replace(/^www\./i, '') || undefined;
  } catch {
    return undefined;
  }
}

/** Every value of a field as text: strings and numbers, one or many. */
const values = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .map((item) => (typeof item === 'string' || typeof item === 'number' ? String(item).trim() : ''))
    .filter(Boolean);

/** Fields the web leaves out of a threat's groups: shown elsewhere on the card, or bookkeeping. */
const THREAT_SKIPPED = new Set([
  'm_date',
  'm_file',
  'm_year',
  'm_source',
  'm_root_domain',
  'm_channel',
  'm_rank_index',
  'm_hash',
  'm_index',
]);
/** Shown first, in this order, as on the web. */
const THREAT_FIRST: readonly { key: string; label: string }[] = [
  { key: 'm_email', label: 'Email' },
  { key: 'm_domain', label: 'Domain' },
  { key: 'm_ip', label: 'IP' },
  { key: 'm_password', label: 'Password' },
];
/** A group shows at most this many values, each cut to this length: some records hold whole pages. */
const GROUP_VALUES = 50;
const VALUE_LENGTH = 300;

/** "m_phone_number" → "Phone number"; short names stay capitals ("URL", "IP"). */
function fieldLabel(key: string): string {
  const words = key
    .replace(/^m_/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!words) return key;
  return words.length < 4 ? words.toUpperCase() : capitalize(words.toLowerCase());
}

/**
 * The web's telemetry groups for a threat: every `m_` field holding a list, except those above and
 * any hash or index; Email, Domain, IP and Password first, then the rest by name.
 */
function threatGroups(raw: RawSearchResult): RecordGroup[] {
  const group = (key: string, label: string) => recordGroup(key, label, values(raw[key]));
  const leading = defined(THREAT_FIRST.map(({ key, label }) => group(key, label)));
  const firstKeys = new Set(THREAT_FIRST.map(({ key }) => key));
  const rest = defined(
    Object.keys(raw)
      .filter(
        (key) =>
          key.startsWith('m_') &&
          Array.isArray(raw[key]) &&
          !THREAT_SKIPPED.has(key) &&
          !firstKeys.has(key) &&
          !/hash|index/i.test(key),
      )
      .map((key) => group(key, fieldLabel(key))),
  ).sort((a, b) => a.label.localeCompare(b.label));
  return [...leading, ...rest];
}

/**
 * IOC's Threats: records from every index, each laid out the same way, as the web's Threats table
 * and its expanded row: the source index ("Leak", "Defacement") as the pill, the record's main
 * address to copy, its date, then the title, domain and description, and every other list field in
 * groups.
 */
function toThreatResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const rank = raw.rank_index ?? raw.m_rank_index ?? raw.m_index ?? raw.index ?? raw.type ?? raw.file_type;
  const label = indexLabel(rank);
  const url = [raw.m_url, raw.m_base_url, raw.m_domain, raw.m_weblink].flatMap(values)[0];
  const domain = [
    raw.m_base_url,
    raw.m_url,
    raw.m_weblink,
    raw.m_web_url,
    raw.m_domain,
    raw.m_root_domain,
    raw.m_websites,
  ]
    .flatMap(values)
    .map(hostOf)
    .find(Boolean);
  const title = [raw.m_title, raw.title, raw.m_name, raw.name].flatMap(values).map(prose).find(Boolean);
  const description = [
    raw.m_important_content,
    raw.m_description,
    raw.m_content,
    raw.m_title,
    raw.description,
    raw.content,
    raw.title,
  ]
    .flatMap(values)
    .map((value) =>
      prose(value)?.replace(/^(description|m_description|content|m_content|title|m_title)\s*[:=-]\s*/i, ''),
    )
    .find(Boolean);
  return {
    ...shared,
    date: parseDate(raw.m_date) ?? parseDate(raw.m_update_date) ?? shared.date,
    tags: label ? [label] : [],
    url,
    meta: [],
    body: {
      kind: 'threat',
      title: clip(title ?? domain ?? 'Untitled record', TITLE_LENGTH),
      domain,
      description: description && description !== title ? clip(description, SNIPPET_LENGTH * 2) : undefined,
      groups: threatGroups(raw),
    },
  };
}

/** A value as matched against the search: lower case, quotes, stars and a `field:` prefix taken off. */
function matchable(value: string): string {
  const lowered = value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^\*+|\*+$/g, '');
  const field = /^[a-z_][a-z0-9_]*:(.+)$/i.exec(lowered);
  return (field ? field[1] : lowered)
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^\*+|\*+$/g, '');
}

/** The values a search looked for: "m_domain:acme.com && m_email:jon@acme.com" → acme.com, jon@acme.com. */
export function searchTerms(query: string): string[] {
  return query
    .split(/\s*(?:\|\||\||&&|&)\s*/)
    .map(matchable)
    .filter((term) => term.length > 0);
}

/**
 * Whether a value is one the search looked for, by the web's rule: either holds the other, or their
 * domains do. Values under three characters never match, so a stray letter doesn't light up a card.
 */
export function isMatch(value: string, terms: readonly string[]): boolean {
  const candidate = matchable(value);
  if (candidate.length < 3 || candidate === '-') return false;
  const host = hostOf(candidate);
  return terms.some((term) => {
    if (term.length < 3) return false;
    if (candidate.includes(term) || term.includes(candidate)) return true;
    const termHost = hostOf(term);
    return (
      !!host &&
      !!termHost &&
      host.includes('.') &&
      termHost.includes('.') &&
      (host.includes(termHost) || termHost.includes(host))
    );
  });
}

export function toSearchResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  switch (section) {
    case 'stealer_model':
      return toStealerResult(raw, section, index);
    case 'defacement_model':
      return toCompromiseResult(raw, section, index);
    case 'social_model':
      return toPostResult(raw, section, index);
    case 'chat_model':
      return toMessageResult(raw, section, index);
    case 'exploit_model':
      return toExploitResult(raw, section, index);
    case 'threat_model':
      return toThreatResult(raw, section, index);
    case 'apt_model':
    case 'malware_model':
      return toAptResult(raw, section, index);
    default:
      return toReportResult(raw, section, index);
  }
}

/** A domain as the web's Domain Index lists it: no scheme, login, path, port or "www.". Undefined for IPs and other text. */
function indexedDomain(value: string): string | undefined {
  const domain = value
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^[^@/\s]+@/, '')
    .split(/[/?#]/)[0]
    .split(':')[0]
    .replace(/^\.+|\.+$/g, '')
    .replace(/^www\./, '');
  return domain.includes('.') && !/\s/.test(domain) && !/^\d+(\.\d+){3}$/.test(domain) ? domain : undefined;
}

/** Every domain the stealer records name, once each, A to Z. */
export function domainsIn(results: SearchResult[]): string[] {
  const domains = new Set<string>();
  for (const { body } of results) {
    if (body.kind !== 'credential') continue;
    for (const value of body.credential.domains) {
      const domain = indexedDomain(value);
      if (domain) domains.add(domain);
    }
  }
  return [...domains].sort();
}
