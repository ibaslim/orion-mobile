import { ENDPOINTS } from '@/constants/endpoints';
import type { SearchSectionKey } from '@/types/search';

/**
 * A module whose screen is a searchable list of reports (the web's `dashboard-result-container`).
 * They differ only in what is here; `components/module/module-screen.tsx` draws them all.
 */
export type ReportModule = {
  key: string;
  /** As the web's sidebar names it. */
  title: string;
  endpoint: string;
  /** What this module adds to the shared body. */
  body: Readonly<Record<string, string | number>>;
  /** Which card and report its records use. */
  section: SearchSectionKey;
  /** Other kinds its records may be, by their `rank_index`; each then uses its own card and report. */
  recordSections?: readonly SearchSectionKey[];
  /** The list's heading before a search. */
  heading: string;
  placeholder: string;
  /** What its records are called in messages, e.g. "No reports". */
  noun: string;
  /** Filters beyond search by, network and creation date, which every one of these modules has. */
  extraFilters: readonly ('contentType' | 'safe' | 'threatType' | 'platform' | 'exploit')[];
  /** Its sections, as tabs under the search bar (the web's sidebar sub-items), sent as `category`. `all` sends nothing. */
  sections?: readonly { value: string; label: string }[];
  /** The open section is sent as `content` too. */
  sectionIsContent?: boolean;
  /** Semantic isn't offered under "Search by". */
  noSemantic?: boolean;
  /** Each page is put newest first, as the server doesn't sort it. */
  newestFirst?: boolean;
};

/** The web's Strategic page. It never asks for fewer than 50 results. */
export const GENERAL_MODULE: ReportModule = {
  key: 'general',
  title: 'General Intelligence',
  endpoint: ENDPOINTS.search.strategic,
  body: { platform_result_count: 50 },
  section: 'generic_model',
  heading: 'Reports',
  placeholder: 'Search reports',
  noun: 'reports',
  extraFilters: ['contentType', 'safe'],
};

/** The web's Data Breach > Databases page, its only section: the page's name is sent as the category. */
export const BREACH_MODULE: ReportModule = {
  key: 'breach',
  title: 'Data Breach',
  endpoint: ENDPOINTS.search.breach,
  body: { category: 'databases' },
  section: 'leak_model',
  heading: 'Databases',
  placeholder: 'Company, domain or leak source',
  noun: 'breaches',
  extraFilters: [],
};

/** The web's Marketplace page. It has no sections, so no category is sent. */
export const MARKETPLACE_MODULE: ReportModule = {
  key: 'marketplace',
  title: 'Marketplace',
  endpoint: ENDPOINTS.search.marketplace,
  body: {},
  section: 'market_model',
  heading: 'Listings',
  placeholder: 'Product, seller or market',
  noun: 'listings',
  extraFilters: [],
};

/**
 * The web's Compromise Monitoring pages (its Defacement category): hacked, phishing and malicious
 * sites. Each section is sent as both `category` and `content`; the threat type filter is `content`
 * too, so it is offered on All only. The web has no semantic search here, and lists each page newest
 * first.
 */
export const COMPROMISE_MODULE: ReportModule = {
  key: 'compromise',
  title: 'Compromise Monitoring',
  endpoint: ENDPOINTS.search.defacement,
  body: {},
  section: 'defacement_model',
  heading: 'Records',
  placeholder: 'Site, IP, team or attacker',
  noun: 'records',
  extraFilters: ['threatType'],
  sections: [
    { value: 'all', label: 'All' },
    { value: 'hacked', label: 'Hacked' },
    { value: 'phishing', label: 'Phishing' },
    { value: 'databases', label: 'Databases' },
  ],
  sectionIsContent: true,
  noSemantic: true,
  newestFirst: true,
};

/**
 * The web's Social pages: posts from social networks, forums and paste sites, and Telegram messages
 * (`chat_model` records, which keep their own card and report). Its sections are sent as `category`;
 * the platform filter covers more platforms and is offered on All only.
 */
export const SOCIAL_MODULE: ReportModule = {
  key: 'social',
  title: 'Social',
  endpoint: ENDPOINTS.search.social,
  body: {},
  section: 'social_model',
  recordSections: ['chat_model'],
  heading: 'Posts',
  placeholder: 'Keyword, username or channel',
  noun: 'posts',
  extraFilters: ['platform'],
  sections: [
    { value: 'all', label: 'All' },
    { value: 'twitter', label: 'Twitter' },
    { value: 'mastodon', label: 'Mastodon' },
    { value: 'pastebin', label: 'Pastebin' },
    { value: 'forum', label: 'Forum' },
    { value: 'reddit', label: 'Reddit' },
    { value: 'facebook', label: 'Facebook' },
    { value: 'youtube', label: 'YouTube' },
  ],
};

/** The web's Exploit pages. They never ask for fewer than 100 results; sections are sent as `category`. */
export const EXPLOIT_MODULE: ReportModule = {
  key: 'exploit',
  title: 'Exploit',
  endpoint: ENDPOINTS.search.exploit,
  body: { platform_result_count: 100 },
  section: 'exploit_model',
  heading: 'Exploits',
  placeholder: 'CVE, product or keyword',
  noun: 'exploits',
  extraFilters: ['exploit'],
  sections: [
    { value: 'all', label: 'All' },
    { value: 'cve', label: 'CVE' },
    { value: 'tools', label: 'Tools' },
    { value: 'zeroday', label: 'Zero-day' },
  ],
};
