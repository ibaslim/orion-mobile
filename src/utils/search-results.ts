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

/** What the card shows between its pills and its footer, by the kind of record. */
export type ResultBody =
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
      /** "Source / host", as the web app's card shows where it was published. */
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

export type Credential = {
  /** The sites the login was saved for (or the IPs, when the log names no site). */
  domains: string[];
  /** The email, username, phone or other identifier. */
  login?: string;
  password?: string;
  /** The infected machine's IP, when it isn't already shown as the site. */
  ip?: string;
  /** The log file it came from, without its folders. */
  file?: string;
};

const SNIPPET_LENGTH = 220;
const TITLE_LENGTH = 160;

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.replace(/\s+/g, ' ').trim() : undefined;

/** Text written for people (titles, content): search highlights (`<em>`) and other markup removed. */
const prose = (value: unknown): string | undefined =>
  text(typeof value === 'string' ? value.replace(/<[^>]*>/g, '') : value);

/** A list of strings; a single string counts as a list of one (some sections send either). */
const list = (value: unknown): string[] => {
  if (typeof value === 'string') return value.trim() ? [value.trim()] : [];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '') : [];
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

const defined = <T,>(items: (T | undefined | false)[]): T[] =>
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
function base(raw: RawSearchResult, section: SearchSectionKey, index: number) {
  const network = text(raw.m_network)?.toLowerCase();
  return {
    id: text(raw.m_hash) ?? text(raw._id) ?? `${section}-${index}`,
    section,
    network: network ? (NETWORKS[network] ?? network) : undefined,
    darknet: network ? DARKNETS.has(network) : false,
    tags: list(raw.m_content_type).map(humanize),
    date: parseDate(raw.m_message_date) ?? parseDate(raw.m_date) ?? parseDate(raw.m_update_date) ?? parseDate(raw.m_creation_date),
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
  const author = text(raw.m_sender_name)?.replace(/^@/, '') ?? text(raw.m_group_name) ?? prose(raw.m_title) ?? 'Unknown author';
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
      snippet: content && content !== title ? (code ? clip(content, SNIPPET_LENGTH) : lines(content, SNIPPET_LENGTH)) : undefined,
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

/** Exploits: risk and date, the title, "source / host", CVE/CWE ids, then target, evidence and PoC. */
function toExploitResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const shared = base(raw, section, index);
  const risk = text(raw.m_risk) ?? 'Unknown';
  const url = text(raw.m_url) ?? text(raw.m_message_sharable_link) ?? list(raw.m_weblink)[0];
  const source = text(raw.m_name) ?? text(raw.m_sender_name);
  const code = text(raw.m_code_snippet) !== undefined;
  return {
    ...shared,
    tags: [],
    source,
    url,
    meta: [],
    body: {
      kind: 'exploit',
      title: clip(prose(raw.m_title) ?? 'Untitled exploit', TITLE_LENGTH),
      risk: capitalize(risk),
      severity: severity(risk),
      origin: [source ?? 'Unknown source', url ? displayUrl(url) : undefined].filter(Boolean).join(' / '),
      ids: [...list(raw.m_cve).slice(0, 4), ...list(raw.m_cwe).slice(0, 3)],
      target: list(raw.m_product)[0] ?? list(raw.m_platform)[0] ?? list(raw.m_vulnerability)[0] ?? list(raw.m_cve)[0],
      evidence: list(raw.m_file_name).length + list(raw.m_weblink).length + (code ? 1 : 0),
      poc: code,
    },
  };
}

/**
 * A stealer-log login, or undefined when the record isn't one (e.g. a file-level record). Mirrors
 * the web app's IOC table: the sites first (`service_domain`, `domain`, `source_domain`, `domains`,
 * else the IPs), then the identifier (email, username, phone, other identifier).
 */
function toCredential(raw: RawSearchResult): Credential | undefined {
  const host = text(raw.m_sub_host);
  const ips = unique(list(raw.ipv4), list(raw.ip));
  const named = unique(list(raw.service_domain), list(raw.domain), list(raw.source_domain), list(raw.domains));
  const domains = named.length ? named : host && host !== '/' ? [host] : ips;
  // The raw line is usually "login:password"; its first part stands in when no login was extracted.
  const login =
    list(raw.email)[0] ??
    list(raw.username)[0] ??
    list(raw.phone)[0] ??
    list(raw.identifier)[0] ??
    text(raw.raw)?.split(':')[0];
  if (!login && !domains.length) return undefined;
  const fileName = text(raw.file_name);
  return {
    domains,
    login,
    password: text(raw.password),
    ip: ips.find((ip) => !domains.includes(ip)),
    file: fileName ? fileName.split(/[\\/]/).pop() : undefined,
  };
}

/** A stealer record: the login, then where it was collected and when, as the web's IOC table row. */
function toStealerResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const credential = toCredential(raw);
  const fallback = text(raw.file_name) ?? text(raw.raw) ?? 'Untitled';
  const date = parseDate(raw.date);
  return {
    id: text(raw.hash) ?? text(raw.m_hash) ?? `${section}-${index}`,
    section,
    source: text(raw.channel),
    darknet: false,
    tags: [],
    date,
    url: text(raw.url),
    meta: defined<Field>([fact('Channel', text(raw.channel)), fact('Date', date ? formatDate(date) : undefined)]),
    body: credential ? { kind: 'credential', credential } : { kind: 'report', title: clip(fallback, TITLE_LENGTH) },
  };
}

/** Pills for sections whose records carry no content type, as the web app shows them. */
const SECTION_TAGS: Partial<Record<SearchSectionKey, string>> = { apt_model: 'APT', malware_model: 'Malware Bazaar' };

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
  return {
    ...shared,
    tags: shared.tags.length ? shared.tags : sectionTag ? [sectionTag] : [],
    source: text(raw.m_sender_name) ?? text(raw.m_team) ?? text(raw.m_company_name) ?? list(raw.m_domain)[0],
    url,
    meta: defined<Field>([
      firstSeen ? fact('First Seen', formatDate(firstSeen)) : fact('Published on', published ? formatDate(published) : '-'),
      fact('Network', shared.network ?? list(raw.m_platform)[0] ?? '-'),
      fact('Status', status(published)),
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

const THREAT_KINDS = new Set<SearchSectionKey>([
  'generic_model',
  'leak_model',
  'market_model',
  'defacement_model',
  'social_model',
  'exploit_model',
  'apt_model',
  'malware_model',
  'news_model',
  'tracking_model',
  'chat_model',
]);

/**
 * IOC's Threats: records from every index, each drawn with its own index's card, with that index
 * ("Defacement", "Leak") as the first pill, as the web app's Source Index column shows it.
 */
function toThreatResult(raw: RawSearchResult, section: SearchSectionKey, index: number): SearchResult {
  const rank = list(raw.rank_index ?? raw.m_rank_index ?? raw.m_index)[0] as SearchSectionKey | undefined;
  const kind = rank && THREAT_KINDS.has(rank) ? rank : 'generic_model';
  const result = toSearchResult(raw, kind, index);
  const label = indexLabel(rank ?? raw.type);
  return {
    ...result,
    section,
    tags: label ? [label, ...result.tags.filter((tag) => tag.toLowerCase() !== label.toLowerCase())] : result.tags,
  };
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
    default:
      return toReportResult(raw, section, index);
  }
}
