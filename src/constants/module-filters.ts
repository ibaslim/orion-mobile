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
};
