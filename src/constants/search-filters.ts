/**
 * The filters each Home tab offers, copied from the web app's filter sidebar
 * (shared/constants/filters.ts in OrionIntelligence-web): IOC has `stealer_filters` (a date range),
 * Deep Search has `consolidated_filters` (network type, creation date range, platform). The web's
 * advanced search builder is left out on purpose.
 */

/** How far back results may go. `days: 0` means no limit. Sent as `daterange`. */
export const DATE_RANGES = [
  { value: 'any', label: 'Any time', days: 0 },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
  { value: '1y', label: 'Last year', days: 365 },
] as const;

export type DateRange = (typeof DATE_RANGES)[number]['value'];

/** The web's "Network Type" (COMMON_NETWORK). `all` sends nothing. */
export const NETWORKS = [
  { value: 'all', label: 'All' },
  { value: 'onion', label: 'Onion' },
  { value: 'i2p', label: 'I2P' },
  { value: 'clearnet', label: 'Clearnet' },
] as const;

export type Network = (typeof NETWORKS)[number]['value'];

/** The web's "Platform" (PLATFORM_FILTER): which index to search. `all` sends nothing. */
export const PLATFORMS = [
  { value: 'all', label: 'All' },
  { value: 'generic_model', label: 'General Intelligence' },
  { value: 'leak_model', label: 'Data Breach' },
  { value: 'exploit_model', label: 'Exploit' },
  { value: 'apt_model', label: 'APT' },
  { value: 'malware_model', label: 'Malware Bazaar' },
  { value: 'market_model', label: 'Marketplace' },
  { value: 'social_model', label: 'Social' },
  { value: 'chat_model', label: 'Chat' },
] as const;

export type Platform = (typeof PLATFORMS)[number]['value'];

/**
 * The row above IOC's Stealers results (credential.component in the web app): narrows the stealer
 * records to those with a password, an employer, a sub domain or a target, by adding
 * `&& m_password:*` (and so on) to the query. Not part of the filter sheet.
 */
export const STEALER_FILTERS = [
  { value: 'all', label: 'All', term: '' },
  { value: 'password', label: 'Password', term: 'm_password:*' },
  { value: 'employer', label: 'Employer', term: 'm_employer:*' },
  { value: 'subdomain', label: 'Subdomain', term: 'm_subdomain:*' },
  { value: 'target', label: 'Target', term: 'm_target:*' },
] as const;

export type StealerFilter = (typeof STEALER_FILTERS)[number]['value'];

export type IocFilters = { range: DateRange; stealer: StealerFilter };

export type DeepFilters = { network: Network; range: DateRange; platform: Platform };

/** Each tab keeps its own filters. */
export type SearchFilters = { ioc: IocFilters; deep: DeepFilters };

export const NO_FILTERS: SearchFilters = {
  ioc: { range: 'any', stealer: 'all' },
  deep: { network: 'all', range: 'any', platform: 'all' },
};
