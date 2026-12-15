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

export type ModuleFilters = {
  match: MatchType;
  network: Network;
  /** "YYYY-MM-DD,YYYY-MM-DD", or "" for any time. */
  daterange: string;
  contentType: ContentType;
  safe: SafeSearch;
};

export const NO_MODULE_FILTERS: ModuleFilters = {
  match: 'or',
  network: 'all',
  daterange: '',
  contentType: 'all',
  safe: 'yes',
};
