import { ENDPOINTS } from '@/constants/endpoints';
import type { Network } from '@/constants/search-filters';

/**
 * The report modules' filters, copied from the web app (`general_filters`, `leak_filters` in
 * shared/constants/filters.ts): network type (shared with Deep Search) and creation date range, plus
 * safe search and content type on General Intelligence, and the "search by" menu from the results
 * toolbar. Which module offers which is in constants/report-modules.ts.
 */

/** The web's "search by" menu, sent as `matchtype`. `or` is its default. */
export const MATCH_TYPES = [
  { value: 'or', label: 'Any term' },
  { value: 'and', label: 'Every term' },
  { value: 'full', label: 'Full query' },
  { value: 'semantic', label: 'Semantic' },
] as const;

export type MatchType = (typeof MATCH_TYPES)[number]['value'];

/** The web's "Content Type" (GENERAL_CONTENT_OPTIONS), sent as `m_content_type`. `all` sends nothing. */
export const CONTENT_TYPES = [
  { value: 'all', label: 'All' },
  { value: 'general', label: 'General' },
  { value: 'swarm', label: 'Swarm' },
  { value: 'forums', label: 'Forums' },
  { value: 'news', label: 'News' },
  { value: 'stolen', label: 'Stolen' },
  { value: 'drugs', label: 'Drugs' },
  { value: 'hacking', label: 'Hacking' },
  { value: 'marketplaces', label: 'Marketplaces' },
  { value: 'cryptocurrency', label: 'Cryptocurrency' },
  { value: 'leaks', label: 'Leaks' },
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number]['value'];

/** The web's "Safe Search". On is its default, and like the web the app then sends nothing. */
export const SAFE_SEARCH = [
  { value: 'yes', label: 'On' },
  { value: 'no', label: 'Off' },
] as const;

export type SafeSearch = (typeof SAFE_SEARCH)[number]['value'];

/** The web's Compromise Monitoring "Type of Content" (DEFACEMENT_CONTENT_OPTIONS), sent as `content`. `all` sends nothing. */
export const THREAT_TYPES = [
  { value: 'all', label: 'All' },
  { value: 'hacked', label: 'Hacked' },
  { value: 'malicious_redirect', label: 'Malicious redirect' },
  { value: 'malware_url', label: 'Malware URL' },
  { value: 'open_directory', label: 'Open directory' },
  { value: 'phishing', label: 'Phishing' },
  { value: 'phishing_domain', label: 'Phishing domain' },
  { value: 'scam', label: 'Scam' },
  { value: 'spam_url', label: 'Spam URL' },
  { value: 'typosquatting', label: 'Typosquatting' },
] as const;

export type ThreatType = (typeof THREAT_TYPES)[number]['value'];

/** The web's Social "Platform" (SOCIAL_PLATFORM_FILTER), sent as `platform`. `all` sends nothing. */
export const SOCIAL_PLATFORMS = [
  { value: 'all', label: 'All' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'forum', label: 'Forum' },
  { value: 'blogger', label: 'Blogger' },
  { value: 'bluesky', label: 'Bluesky' },
  { value: 'devto', label: 'Dev.to' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'habr', label: 'Habr' },
  { value: 'hackernoon', label: 'HackerNoon' },
  { value: 'hashnode', label: 'Hashnode' },
  { value: 'mastodon', label: 'Mastodon' },
  { value: 'medium', label: 'Medium' },
  { value: 'microblog', label: 'Micro.blog' },
  { value: 'misskey', label: 'Misskey' },
  { value: 'nostr', label: 'Nostr' },
  { value: 'pastebin', label: 'Pastebin' },
  { value: 'pleroma', label: 'Pleroma' },
  { value: 'primal', label: 'Primal' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'stackoverflow', label: 'Stack Overflow' },
  { value: 'substack', label: 'Substack' },
  { value: 'gettr', label: 'Gettr' },
  { value: 'pinterest', label: 'Pinterest' },
  { value: 'plurk', label: 'Plurk' },
  { value: 'threads', label: 'Threads' },
  { value: 'twitter', label: 'Twitter' },
  { value: 'youtube', label: 'YouTube' },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number]['value'];

/** Fields only some modules filter by, each sent under its own name. */
export type FieldKey =
  | 'm_severity'
  | 'm_risk'
  | 'm_remote_type'
  | 'm_platform'
  | 'm_cve'
  | 'm_cwe'
  | 'm_product'
  | 'm_tags'
  | 'content'
  | 'family'
  | 'm_country'
  | 'content_type'
  | 'm_reporter';

/** A field with a few fixed values; the empty one means all. */
export type FieldChoice = { key: FieldKey; title: string; options: readonly { value: string; label: string }[] };

/** A field whose values the server knows: typed, with suggestions. */
export type FieldLookup = {
  key: FieldKey;
  title: string;
  placeholder: string;
  /** The values are ids in capitals (CVE, CWE), which say what they are without the title. */
  capitals?: boolean;
  /** Where all its values come from, and their name in the answer. Without it, Exploit's suggestions are asked. */
  from?: { endpoint: string; list: string };
};

/** The web's Exploit filters with fixed choices (EXPLOIT_STRICT_FILTERS), each sent under its own key. */
export const EXPLOIT_CHOICES: readonly FieldChoice[] = [
  {
    key: 'm_severity',
    title: 'Severity',
    options: [
      { value: '', label: 'All' },
      { value: 'critical', label: 'Critical' },
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' },
      { value: 'info', label: 'Info' },
      { value: 'unknown', label: 'Unknown' },
    ],
  },
  {
    key: 'm_risk',
    title: 'Risk',
    options: [
      { value: '', label: 'All' },
      { value: 'critical', label: 'Critical' },
      { value: 'high', label: 'High' },
      { value: 'medium', label: 'Medium' },
      { value: 'low', label: 'Low' },
      { value: 'info', label: 'Info' },
    ],
  },
  {
    key: 'm_remote_type',
    title: 'Remote type',
    options: [
      { value: '', label: 'All' },
      { value: 'remote', label: 'Remote' },
      { value: 'local', label: 'Local' },
      { value: 'physical', label: 'Physical' },
      { value: 'adjacent', label: 'Adjacent' },
      { value: 'unknown', label: 'Unknown' },
    ],
  },
  {
    key: 'm_platform',
    title: 'Platform',
    options: [
      { value: '', label: 'All' },
      { value: 'windows', label: 'Windows' },
      { value: 'linux', label: 'Linux' },
      { value: 'macos', label: 'macOS' },
      { value: 'android', label: 'Android' },
      { value: 'ios', label: 'iOS' },
      { value: 'web', label: 'Web' },
      { value: 'php', label: 'PHP' },
      { value: 'java', label: 'Java' },
      { value: 'multiple', label: 'Multiple' },
      { value: 'unknown', label: 'Unknown' },
    ],
  },
];

/** The web's Exploit filters whose values the server suggests (EXPLOIT_TEXT_FILTERS). */
export const EXPLOIT_LOOKUPS: readonly FieldLookup[] = [
  { key: 'm_cve', title: 'CVE', placeholder: 'CVE-2024-12345', capitals: true },
  { key: 'm_cwe', title: 'CWE', placeholder: 'CWE-79', capitals: true },
  { key: 'm_product', title: 'Product', placeholder: 'Product name' },
  { key: 'm_tags', title: 'Tag', placeholder: 'rce, poc or exploit' },
];

/** Actors & Malware's All tab (APT_INTEL_CONTENT_FILTER). */
export const ACTOR_CHOICES: readonly FieldChoice[] = [
  {
    key: 'content',
    title: 'Content type',
    options: [
      { value: '', label: 'All' },
      { value: 'apt', label: 'APT' },
      { value: 'malware', label: 'Malware' },
      { value: 'defacement', label: 'Compromise Monitoring' },
    ],
  },
];

/** Its APT tab (threat_intel_apt_filters). */
export const APT_LOOKUPS: readonly FieldLookup[] = [
  {
    key: 'family',
    title: 'Family',
    placeholder: 'Malware family',
    from: { endpoint: ENDPOINTS.search.aptOptions, list: 'families' },
  },
  {
    key: 'm_country',
    title: 'Country',
    placeholder: 'Country',
    from: { endpoint: ENDPOINTS.search.aptOptions, list: 'countries' },
  },
];

/** Its Malware tab (threat_intel_malware_filters). */
export const MALWARE_LOOKUPS: readonly FieldLookup[] = [
  {
    key: 'm_country',
    title: 'Country',
    placeholder: 'Country',
    from: { endpoint: ENDPOINTS.search.malwareOptions, list: 'countries' },
  },
  {
    key: 'content_type',
    title: 'Content type',
    placeholder: 'File type',
    from: { endpoint: ENDPOINTS.search.malwareOptions, list: 'content_types' },
  },
  {
    key: 'm_reporter',
    title: 'Reporter',
    placeholder: 'Who reported it',
    from: { endpoint: ENDPOINTS.search.malwareOptions, list: 'reporters' },
  },
];

export type ModuleFilters = {
  /** The module's open tab (`ReportModule.sections`). Not in the filter sheet, so it has no chip. */
  section: string;
  match: MatchType;
  network: Network;
  /** "YYYY-MM-DD,YYYY-MM-DD", or "" for any time. */
  daterange: string;
  contentType: ContentType;
  safe: SafeSearch;
  threatType: ThreatType;
  platform: SocialPlatform;
  /** The open module's own fields (`ReportModule.choices` and `lookups`). Unset ones are missing. */
  fields: Partial<Record<FieldKey, string>>;
};

export const NO_MODULE_FILTERS: ModuleFilters = {
  section: 'all',
  match: 'or',
  network: 'all',
  daterange: '',
  contentType: 'all',
  safe: 'yes',
  threatType: 'all',
  platform: 'all',
  fields: {},
};
