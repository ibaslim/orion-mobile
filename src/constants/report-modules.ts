import { ENDPOINTS } from '@/constants/endpoints';
import {
  ACTOR_CHOICES,
  APT_LOOKUPS,
  EXPLOIT_CHOICES,
  EXPLOIT_LOOKUPS,
  MALWARE_LOOKUPS,
  type FieldChoice,
  type FieldLookup,
} from '@/constants/module-filters';
import type { ReportType } from '@/services/report';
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
  /** The type its reports open as, when not the one its cards have in Deep Search. */
  reportType?: ReportType;
  /** The list's heading before a search. */
  heading: string;
  placeholder: string;
  /** What its records are called in messages, e.g. "No reports". */
  noun: string;
  /** Filters beyond search by, network and creation date, which every one of these modules has. */
  extraFilters: readonly ('contentType' | 'safe' | 'threatType' | 'platform')[];
  /** Its own filter fields: those with fixed values, then those the server suggests values for. */
  choices?: readonly FieldChoice[];
  lookups?: readonly FieldLookup[];
  /** Its sections, as tabs under the search bar (the web's sidebar sub-items), sent as `category`. `all` sends nothing. The first is open at the start. */
  sections?: readonly ModuleSection[];
  /** What the open section is sent as, when not its own value. */
  category?: string;
  /** The open section is sent as `content` too. */
  sectionIsContent?: boolean;
  /** Network type isn't offered. */
  noNetwork?: boolean;
  /** Semantic isn't offered under "Search by". */
  noSemantic?: boolean;
  /** Each page is put newest first, as the server doesn't sort it. */
  newestFirst?: boolean;
};

/** A tab of a module. `use` is what differs from the module while it is open. */
export type ModuleSection = {
  value: string;
  label: string;
  use?: Partial<Omit<ReportModule, 'key' | 'title' | 'sections'>>;
};

/** The module as its open section has it. */
export function moduleAt(module: ReportModule, section: string): ReportModule {
  const use = module.sections?.find((item) => item.value === section)?.use;
  return use ? { ...module, ...use } : module;
}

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
  extraFilters: [],
  choices: EXPLOIT_CHOICES,
  lookups: EXPLOIT_LOOKUPS,
  sections: [
    { value: 'all', label: 'All' },
    { value: 'cve', label: 'CVE' },
    { value: 'tools', label: 'Tools' },
    { value: 'zeroday', label: 'Zero-day' },
  ],
};

/**
 * The web's Actors and Malware pages (APT Intel), which never ask for fewer than 100 results. All
 * mixes APT, malware and compromise records, each shown as the web's APT card. Compromised Actors is
 * really Compromise Monitoring's Hacked list, so it uses that endpoint, card and report. The APT and
 * Malware tabs have their own filters, without a network type.
 */
export const ACTORS_MODULE: ReportModule = {
  key: 'actors',
  title: 'Actors and Malware',
  endpoint: ENDPOINTS.search.aptIntel,
  body: { platform_result_count: 100 },
  section: 'apt_model',
  heading: 'Records',
  placeholder: 'Actor, family, hash or country',
  noun: 'records',
  extraFilters: [],
  choices: ACTOR_CHOICES,
  sections: [
    { value: 'all', label: 'All' },
    { value: 'apt', label: 'APT', use: { noNetwork: true, choices: undefined, lookups: APT_LOOKUPS } },
    { value: 'malware', label: 'Malware', use: { noNetwork: true, choices: undefined, lookups: MALWARE_LOOKUPS } },
    {
      value: 'compromised-actors',
      label: 'Compromised',
      use: {
        endpoint: ENDPOINTS.search.defacement,
        body: {},
        category: 'hacked',
        sectionIsContent: true,
        section: 'defacement_model',
        choices: undefined,
        noSemantic: true,
        newestFirst: true,
      },
    },
  ],
};

/**
 * The web's News Feed pages. They search the breach endpoint, like Data Breach, with the section as
 * `category`; there is no All. Reports open from here as `news`, not `breach` as in Deep Search.
 */
export const FEED_MODULE: ReportModule = {
  key: 'feed',
  title: 'News and Feed',
  endpoint: ENDPOINTS.search.breach,
  body: {},
  section: 'news_model',
  reportType: 'news',
  heading: 'News',
  placeholder: 'Headline, company or keyword',
  noun: 'news',
  extraFilters: [],
  sections: [
    { value: 'news', label: 'News' },
    {
      value: 'tracking',
      label: 'Tracking',
      use: { section: 'tracking_model', heading: 'Tracked breaches', noun: 'tracked breaches' },
    },
  ],
};
