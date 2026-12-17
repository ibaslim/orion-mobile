import type { RawReport } from '@/services/report';
import { repaired, type Field } from '@/utils/search-results';

/** One "Metadata" tab: a field of the record that holds a list. */
export type ReportList = {
  key: string;
  label: string;
  values: string[];
  /** Shown as text, not as rows. */ prose: boolean;
  /** The whole text, when it is markdown: drawn formatted instead of `values`. */
  markdown?: string;
};

export type ChatReport = {
  title: string;
  channelUrl?: string;
  tags: string[];
  code?: string;
  sections: string[];
  link?: string;
  facts: Field[];
  lists: ReportList[];
  json: string;
};

/** Fields the web never lists under Metadata (`REPORT_METADATA_HIDDEN_KEYS`). */
const HIDDEN = new Set([
  '_id',
  'id',
  'rank_index',
  'm_embedding',
  'm_title',
  'm_content',
  'm_important_content',
  'm_url',
  'm_source_url',
  'm_base_url',
  'm_hash',
  'm_hash_content',
  'm_hash_url',
  'm_validity_score',
  'm_crawl_status',
  'm_last_crawled_at',
  'm_creation_date',
  'm_update_date',
  'm_updation_date',
  'm_scrap_file',
  'm_scrape_file',
  'creation_date',
  'update_date',
  'updation_date',
  'created_at',
  'updated_at',
  'scrap_file',
  'scrape_file',
]);

/** Fields holding comment threads: each comment is shown as "who - when: text". */
const COMMENT_KEYS = new Set([
  'm_comments',
  'm_post_comments',
  'm_post_comments_list',
  'm_post_comment_list',
  'm_comment_list',
  'm_comments_list',
  'comments',
  'comment_items',
  'comment_details',
  'comments_list',
  'post_comments_list',
  'm_replies',
  'replies',
  'm_thread_comments',
  'thread_comments',
]);

/** A list shows at most this many values, as on the web. */
const LIST_LIMIT = 100;

/** A field as text: repaired and trimmed, objects as JSON, nothing as an empty string. */
export const fieldText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return repaired(value).trim();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

/** Something worth a row: not empty, not an empty list. */
const present = (value: unknown): boolean =>
  Array.isArray(value) ? value.some((item) => fieldText(item) !== '') : fieldText(value) !== '';

/** A field as one line of text: a list is joined with commas. */
export const joined = (value: unknown): string =>
  Array.isArray(value) ? value.map(fieldText).filter(Boolean).join(', ') : fieldText(value);

/** "m_sender_username" → "Sender Username"; short names stay capitals ("IP"), as the web's `formatKeyLabel`. */
export function keyLabel(key: string): string {
  if (key === 'm_person') return 'Entity';
  const cleaned = key.replace(/^m_/, '').replace(/[^a-zA-Z0-9]/g, ' ');
  return cleaned.length < 4
    ? cleaned.toUpperCase()
    : cleaned.toLowerCase().replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1));
}

/** An address's host, "www." dropped. */
function hostOf(url: string): string {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./i, '');
  } catch {
    return url
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split(/[/?]/)[0];
  }
}

const looksLikeUrl = (value: string) =>
  /^(https?:\/\/|www\.)/i.test(value) || /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}/i.test(value);

/** The web's channel title: the name (a URL-like name shown as its host), else the channel address's host. */
function channelTitle(name: string, url: string): string {
  if (name) return looksLikeUrl(name) ? hostOf(name) : name;
  return url ? hostOf(url) : 'Untitled Channel';
}

/** "Dec 7, 2026", read in UTC as the web does; text that isn't a date is shown as sent. */
function dateLabel(value: unknown): string | undefined {
  const raw = fieldText(Array.isArray(value) ? value[0] : value);
  if (!raw) return undefined;
  const date = new Date(raw);
  return Number.isNaN(date.getTime())
    ? raw
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** The web hides forum message ids that are really page slugs (long, or URL-encoded). */
function messageId(raw: RawReport): string | undefined {
  const id = fieldText(raw.m_message_id);
  if (!id) return undefined;
  const encoded = /%[0-9a-f]{2}/i.test(id);
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {}
  const forum = joined(raw.m_platform).toLowerCase().includes('forum');
  const slug =
    (forum && (encoded || (decoded.length > 80 && /[-_/]/.test(decoded)))) || (encoded && decoded.length > 80);
  return slug ? undefined : id;
}

/** A comment as "who - when: text", from the many shapes comment fields come in. */
function comments(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(comments);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        return comments(JSON.parse(trimmed));
      } catch {
        return [trimmed];
      }
    }
    return [trimmed];
  }
  if (typeof value === 'object') {
    const c = value as Record<string, unknown>;
    const text =
      c.text ??
      c.comment ??
      c.comment_text ??
      c.m_comment_text ??
      c.m_comment ??
      c.m_text ??
      c.content ??
      c.comment_content ??
      c.m_content ??
      c.message ??
      c.body ??
      c.m_body ??
      c.comment_body ??
      c.reply ??
      c.reply_content ??
      c.description;
    if (text) {
      const who =
        c.sender_name ??
        c.m_sender_name ??
        c.author ??
        c.m_author ??
        c.comment_author ??
        c.username ??
        c.m_username ??
        c.user ??
        c.name ??
        c.from;
      const when = c.m_date ?? c.date ?? c.datetime ?? c.created_at ?? c.timestamp ?? c.time ?? c.m_time;
      const meta = [who, when].map(fieldText).filter(Boolean).join(' - ');
      return [meta ? `${meta}: ${fieldText(text)}` : fieldText(text)];
    }
    return [...COMMENT_KEYS].flatMap((key) => comments(c[key]));
  }
  return [String(value)];
}

/**
 * The web's Metadata tabs: the content (split into lines) and the AI summary first, then every other
 * field holding a list, except the hidden ones. Email, entity or content type leads when there is no
 * content, as on the web.
 */
function metadataLists(raw: RawReport, content: string): ReportList[] {
  const lists: ReportList[] = [];
  if (content.trim()) {
    const lines = content
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    lists.push({ key: 'm_content', label: 'Content', values: lines.slice(0, LIST_LIMIT), prose: true });
  }
  const summary = Array.isArray(raw.m_summary) ? fieldText(raw.m_summary[0]) : '';
  if (summary) lists.push({ key: 'm_summary', label: 'Summary', values: [summary], prose: true });
  for (const key of Object.keys(raw)) {
    const value = raw[key];
    if (!Array.isArray(value) || value.length === 0 || HIDDEN.has(key) || key === 'm_summary') continue;
    const values = (COMMENT_KEYS.has(key) ? comments(value) : value.map(fieldText)).filter(Boolean).slice(0, LIST_LIMIT);
    if (values.length) lists.push({ key, label: keyLabel(key), values, prose: false });
  }
  if (!content.trim()) {
    const lead = ['m_email', 'm_entity', 'm_content_type']
      .map((key) => lists.findIndex((list) => list.key === key))
      .find((at) => at > 0);
    if (lead !== undefined) lists.unshift(...lists.splice(lead, 1));
  }
  return lists;
}

/** The labelled facts the web lists under the content, those the record has, in its order. */
function reportFacts(raw: RawReport): Field[] {
  const rows: [string, unknown][] = [
    [
      'Message date',
      dateLabel(
        [
          raw.m_date,
          raw.m_message_date,
          raw.message_date,
          raw.date,
          raw.created_at,
          raw.m_created_at,
          raw.m_creation_date,
          raw.m_update_date,
          raw.m_time,
        ].find(present),
      ) ?? 'Not available',
    ],
    ['Views', raw.m_views],
    ['Sender username', raw.m_sender_username],
    ['Sender', raw.m_sender_name],
    ['Message ID', messageId(raw)],
    ['Platform', raw.m_platform],
    ['Network', raw.m_network],
    ['Post likes', raw.m_post_likes],
    ['Post shares', raw.m_post_shares],
    ['Post comments', raw.m_post_comments_count],
    ['Post tags', raw.m_post_tags],
    ['Post views', raw.m_post_views],
    ['Post expiry', raw.m_post_expiry],
    ['Comment count', raw.m_comment_count],
    ['Likes', raw.m_likes],
    ['Retweets', raw.m_retweets],
    ['Commenters', raw.m_commenters],
  ];
  return rows.filter(([, value]) => present(value)).map(([label, value]) => ({ label, value: joined(value) }));
}

/**
 * The web's sections: the content's lines of more than a few words, at most 12. When no line is
 * that long (short posts), its lines as they are, so a post with text never reads as empty.
 */
function contentSections(content: string): string[] {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const long = lines.filter((line) => (line.match(/ /g) ?? []).length > 5);
  return (long.length ? long : lines).slice(0, 12);
}

/** At most this much text per section, as the web cuts them. */
const SECTION_LENGTH = 550;

export function toChatReport(raw: RawReport): ChatReport {
  const content = typeof raw.m_content === 'string' ? raw.m_content : '';
  const types = (Array.isArray(raw.m_content_type) ? raw.m_content_type : [raw.m_content_type])
    .map(fieldText)
    .filter(Boolean);
  const isCode = types.some((type) => type.includes('code'));
  const channelUrl = fieldText(raw.m_channel_url) || undefined;
  const clip = (text: string) => (text.length > SECTION_LENGTH ? `${text.slice(0, SECTION_LENGTH)}…` : text);
  return {
    title: clip(channelTitle(fieldText(raw.m_channel_name), channelUrl ?? '')),
    channelUrl,
    tags: [
      ...new Set(
        [joined(raw.m_platform), joined(raw.m_network), ...types.map((type) => type.replace(/_/g, ' '))].filter(
          Boolean,
        ),
      ),
    ],
    code: isCode
      ? content
          .split('\n')
          .filter((line) => line.trim())
          .join('\n') || undefined
      : undefined,
    sections: isCode ? [] : contentSections(content).map(clip),
    link: fieldText(raw.m_message_sharable_link) || undefined,
    facts: reportFacts(raw),
    lists: metadataLists(raw, content),
    // The embedding is thousands of numbers that mean nothing to read and slow the view down.
    json: JSON.stringify(raw, (key, value) => (key === 'm_embedding' ? undefined : value), 2),
  };
}

/**
 * The web's report status. Usually from how long ago the record was last seen (within 5 days
 * Active, 10 Idle, else Inactive); generic (strategic) reports show the crawler's own status.
 */
export type ReportStatus = { label: string; tone: 'good' | 'warn' | 'bad' };

export type GeneralReport = {
  title: string;
  /** `null` for a report that never has one, undefined when this record's is missing. */
  description?: string | null;
  webReference?: string;
  url?: string;
  /** The address is a reported malicious or hacked site: opening it asks first. */
  unsafe?: boolean;
  tags: string[];
  facts: Field[];
  /** Exploit reports have none, as on the web. */
  status?: ReportStatus;
  code?: string;
  lists: ReportList[];
  json: string;
};

/** The web's `previewText`: spaces collapsed, cut at a word with "…". */
function previewText(value: string, limit: number, cutAtSource = false): string {
  const textValue = value.replace(/\s+/g, ' ').trim();
  if (textValue.length <= limit && !cutAtSource) return textValue;
  const cut = textValue.slice(0, limit);
  const boundary = cut.lastIndexOf(' ');
  return `${(boundary > 0 ? cut.slice(0, boundary) : cut).replace(/[\s.,;:!?\-–—]+$/, '')}…`;
}

function statusOf(value: string): ReportStatus {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return { label: 'Inactive', tone: 'bad' };
  const days = (Date.now() - date.getTime()) / 86_400_000;
  return days <= 5
    ? { label: 'Active', tone: 'good' }
    : days <= 10
      ? { label: 'Idle', tone: 'warn' }
      : { label: 'Inactive', tone: 'bad' };
}

/** A generic page's crawl status, as the web colours it: active green, stale amber, anything else red. */
function crawlStatus(value: unknown): ReportStatus {
  const label = fieldText(value) || 'inactive';
  return { label, tone: label === 'active' ? 'good' : label === 'stale' ? 'warn' : 'bad' };
}

/** The web's `markdownPreviewText`: exploit write-ups are markdown, shown as plain text in the description. */
function markdownPreview(value: string): string {
  return value
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/gm, ' ')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/!\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!\w)__([^_\n]+)__(?!\w)/g, '$1')
    .replace(/(?<![\w*])\*([^*\n]+)\*(?![\w*])/g, '$1')
    .replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, '$1');
}

/** An address as the web shows it: host and path, without the scheme, "www." or a trailing slash. */
export function displayAddress(url: string): string {
  try {
    const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return `${parsed.hostname.replace(/^www\./i, '')}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return url;
  }
}

/**
 * The general report's Metadata (`report_general`): the extracted sections and the content first,
 * then every field with a value, lists and single values alike, minus the hidden ones and the code
 * snippet (shown on its own).
 */
function generalLists(raw: RawReport, content: string, markdown: boolean): ReportList[] {
  const lists: ReportList[] = [];
  const sections = Array.isArray(raw.m_section) ? raw.m_section.map(fieldText).filter(Boolean) : [];
  if (content.trim()) {
    const lines = content
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    lists.push({
      key: 'm_content',
      label: 'Content',
      values: lines.slice(0, LIST_LIMIT),
      prose: true,
      markdown: markdown ? content : undefined,
    });
  }
  if (sections.length) {
    lists.push({ key: 'm_section', label: 'Section', values: sections.slice(0, LIST_LIMIT), prose: true });
  }
  for (const key of Object.keys(raw)) {
    if (key === 'm_section' || key === 'm_code_snippet' || HIDDEN.has(key)) continue;
    const value = raw[key];
    let values: string[];
    if (Array.isArray(value)) {
      values = (COMMENT_KEYS.has(key) ? comments(value) : value.map(fieldText)).filter(Boolean);
    } else if (value === null || value === undefined || typeof value === 'object') {
      continue;
    } else {
      values = [fieldText(value)].filter(Boolean);
    }
    if (values.length) lists.push({ key, label: keyLabel(key), values: values.slice(0, LIST_LIMIT), prose: false });
  }
  return lists;
}

/**
 * A general report (breach, i.e. leak, tracking and news; strategic, i.e. generic; marketplace;
 * exploit; APT and malware), as the web's `report_general`: the title, description, web reference
 * and address, then Published on, Network, Last checked on, Status and Tags, the Metadata tabs, the
 * code snippet and the raw record. By type, as on the web: strategic dates both facts from
 * `m_last_crawled_at` and shows the crawl status; exploit has no status and its markdown is
 * flattened in the description and drawn formatted in the Content tab.
 */
export function toGeneralReport(raw: RawReport, type: string): GeneralReport {
  const strategic = type === 'strategic';
  const exploit = type === 'exploit';
  const content = typeof raw.m_content === 'string' ? repaired(raw.m_content) : '';
  const summary = typeof raw.m_important_content === 'string' ? repaired(raw.m_important_content) : '';
  const url = fieldText(raw.m_url) || fieldText(raw.m_source_url) || fieldText(raw.m_base_url) || undefined;
  const rawTitle = fieldText(raw.m_title);
  const title = rawTitle
    ? looksLikeUrl(rawTitle)
      ? displayAddress(rawTitle)
      : rawTitle
    : url
      ? displayAddress(url)
      : '';
  const source = summary || content;
  const cutAtSource = !!summary && content.length > summary.length && content.startsWith(summary);
  const reportDate = [raw.m_date, raw.m_published_date, raw.m_first_seen].map(fieldText).find(Boolean) ?? '';
  const statusDate = fieldText(raw.m_creation_date) || fieldText(raw.m_update_date) || reportDate;
  const code = Array.isArray(raw.m_code_snippet) ? raw.m_code_snippet.map(fieldText).join('\n') : fieldText(raw.m_code_snippet);
  const reference = fieldText(raw.m_ref_html);
  return {
    title: previewText(title || 'Title not available', 150),
    description: source.trim() ? previewText(exploit ? markdownPreview(source) : source, 650, cutAtSource) : undefined,
    webReference: reference ? previewText(reference, 650) : undefined,
    url,
    tags: (Array.isArray(raw.m_content_type) ? raw.m_content_type : [raw.m_content_type])
      .map(fieldText)
      .filter(Boolean)
      .map((tag) => tag.replace(/_/g, ' ')),
    facts: [
      { label: 'Published on', value: dateLabel(strategic ? raw.m_last_crawled_at : reportDate) ?? '-' },
      { label: 'Network', value: joined(raw.m_network) || joined(raw.m_platform) || '-' },
      { label: 'Last checked on', value: dateLabel(strategic ? raw.m_last_crawled_at : raw.m_update_date) ?? '-' },
    ],
    status: exploit ? undefined : strategic ? crawlStatus(raw.m_crawl_status) : statusOf(statusDate),
    code: code.trim() || undefined,
    lists: generalLists(raw, content, exploit),
    json: JSON.stringify(raw, (key, value) => (key === 'm_embedding' ? undefined : value), 2),
  };
}

/**
 * A Compromise Monitoring record, as the web's `report-defacement`: the target, then Saved on, Team,
 * Breach, IP and Location, with the IOC type when the feed names one, else the defacer and web
 * server; then the Metadata tabs and the raw record. The web's takedown request isn't ported.
 */
export function toCompromiseReport(raw: RawReport): GeneralReport {
  const url = fieldText(raw.m_url) || undefined;
  const types = joined(raw.m_ioc_type);
  const source = fieldText(Array.isArray(raw.m_source_url) ? raw.m_source_url[0] : raw.m_source_url);
  const facts: [string, string | undefined][] = [
    ['Saved on', dateLabel(raw.m_date)],
    ...(types ? [] : ([['Defacer', joined(raw.m_attacker)]] as [string, string][])),
    ['Team', fieldText(raw.m_team)],
    types ? ['IOC type', types.replace(/_/g, ' ')] : ['Web server', joined(raw.m_web_server)],
    ['Breach', source && displayAddress(source)],
    ['IP', joined(raw.m_ip)],
    ['Location', joined(raw.m_location)],
  ];
  return {
    title: url ? hostOf(url) : 'Target not available',
    description: null,
    url,
    unsafe: true,
    tags: [],
    facts: facts.map(([label, value]) => ({ label, value: value || '-' })),
    lists: metadataLists(raw, typeof raw.m_content === 'string' ? raw.m_content : ''),
    json: JSON.stringify(raw, (key, value) => (key === 'm_embedding' ? undefined : value), 2),
  };
}
