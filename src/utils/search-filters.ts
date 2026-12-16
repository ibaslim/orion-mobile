import {
  CONTENT_TYPES,
  MATCH_TYPES,
  SOCIAL_PLATFORMS,
  THREAT_TYPES,
  type FieldKey,
  type ModuleFilters,
} from '@/constants/module-filters';
import { moduleAt, type ReportModule } from '@/constants/report-modules';
import {
  DATE_RANGES,
  NETWORKS,
  NO_FILTERS,
  PASSWORD_CHARACTERS,
  PLATFORMS,
  type DateRange,
  type DeepFilters,
  type IocFilters,
  type PasswordScheme,
  type SearchFilters,
} from '@/constants/search-filters';
import type { SearchMode } from '@/services/search';
import { rangeLabel, toDay } from '@/utils/calendar';

const labelOf = <V extends string>(options: readonly { value: V; label: string }[], value: V) =>
  options.find((option) => option.value === value)?.label ?? value;

export type FilterChip = { id: string; label: string; /** The filters without this one. */ without: SearchFilters };

/** One chip per filter in use on this tab, each knowing how to remove itself. */
export function filterChips(filters: SearchFilters, mode: SearchMode): FilterChip[] {
  const chips: FilterChip[] = [];
  if (mode === 'ioc') {
    const ioc = filters.ioc;
    const set = (next: Partial<IocFilters>) => ({ ...filters, ioc: { ...ioc, ...next } });
    if (ioc.daterange) chips.push({ id: 'range', label: rangeLabel(ioc.daterange), without: set({ daterange: '' }) });
    const { minLength, maxLength } = ioc.password;
    const setPassword = (next: Partial<PasswordScheme>) => set({ password: { ...ioc.password, ...next } });
    if (minLength !== null || maxLength !== null) {
      const length =
        maxLength === null ? `${minLength}+` : minLength === null ? `up to ${maxLength}` : `${minLength} to ${maxLength}`;
      chips.push({
        id: 'length',
        label: `Password of ${length} characters`,
        without: setPassword({ minLength: null, maxLength: null }),
      });
    }
    for (const { key, label } of PASSWORD_CHARACTERS) {
      if (ioc.password[key])
        chips.push({ id: key, label: `Password with ${label.toLowerCase()}`, without: setPassword({ [key]: false }) });
    }
    return chips;
  }

  const deep = filters.deep;
  const set = (next: Partial<DeepFilters>) => ({ ...filters, deep: { ...deep, ...next } });
  if (deep.network !== 'all')
    chips.push({ id: 'network', label: labelOf(NETWORKS, deep.network), without: set({ network: 'all' }) });
  if (deep.daterange) chips.push({ id: 'range', label: rangeLabel(deep.daterange), without: set({ daterange: '' }) });
  if (deep.platform !== 'all')
    chips.push({ id: 'platform', label: labelOf(PLATFORMS, deep.platform), without: set({ platform: 'all' }) });
  return chips;
}

/** A module's own fields with one set, or taken out when `value` is empty. */
export function withField(
  fields: ModuleFilters['fields'],
  key: FieldKey,
  value: string,
): ModuleFilters['fields'] {
  const next = { ...fields };
  if (value) next[key] = value;
  else delete next[key];
  return next;
}

/**
 * The filters with another of the module's tabs open. What the new tab doesn't offer is dropped:
 * it would narrow the list unseen, or be sent to an endpoint that doesn't know it.
 */
export function withSection(module: ReportModule, filters: ModuleFilters, section: string): ModuleFilters {
  const next = moduleAt(module, section);
  const offered = new Set<string>([...(next.choices ?? []), ...(next.lookups ?? [])].map(({ key }) => key));
  return {
    ...filters,
    section,
    // A section is a threat type or platform of its own.
    threatType: 'all',
    platform: 'all',
    network: next.noNetwork ? 'all' : filters.network,
    match: next.noSemantic && filters.match === 'semantic' ? 'or' : filters.match,
    fields: Object.fromEntries(Object.entries(filters.fields).filter(([key]) => offered.has(key))),
  };
}

/** One chip per report module filter in use, each knowing the filters without it. */
export function moduleFilterChips(
  module: ReportModule,
  filters: ModuleFilters,
): { id: string; label: string; without: ModuleFilters }[] {
  const { match, network, daterange, contentType, safe, threatType, platform } = filters;
  const chips: { id: string; label: string; without: ModuleFilters }[] = [];
  const add = (id: string, label: string, reset: Partial<ModuleFilters>) =>
    chips.push({ id, label, without: { ...filters, ...reset } });
  if (match !== 'or') add('match', labelOf(MATCH_TYPES, match), { match: 'or' });
  if (network !== 'all') add('network', labelOf(NETWORKS, network), { network: 'all' });
  if (daterange) add('range', rangeLabel(daterange), { daterange: '' });
  if (contentType !== 'all') add('content', labelOf(CONTENT_TYPES, contentType), { contentType: 'all' });
  if (threatType !== 'all') add('threat', labelOf(THREAT_TYPES, threatType), { threatType: 'all' });
  if (platform !== 'all') add('platform', labelOf(SOCIAL_PLATFORMS, platform), { platform: 'all' });
  for (const { key, title, options } of module.choices ?? []) {
    const value = filters.fields[key];
    // Named, as severity and risk share their values.
    if (value)
      add(key, `${title}: ${options.find((option) => option.value === value)?.label ?? value}`, {
        fields: withField(filters.fields, key, ''),
      });
  }
  for (const { key, title, capitals } of module.lookups ?? []) {
    const value = filters.fields[key];
    // "CVE-2024-1" says what it is; a product or tag doesn't.
    if (value)
      add(key, capitals ? value : `${title}: ${value}`, { fields: withField(filters.fields, key, '') });
  }
  if (safe !== 'yes') add('safe', 'Safe search off', { safe: 'yes' });
  return chips;
}

/** How many filters are set on this tab, for the badge on the filter button. */
export const filterCount = (filters: SearchFilters, mode: SearchMode) => filterChips(filters, mode).length;

/** This tab's filters back to none; the other tab's stay. */
export const clearFilters = (filters: SearchFilters, mode: SearchMode): SearchFilters =>
  mode === 'ioc'
    ? // The rows above the results aren't in the sheet, so clearing the sheet leaves them as they are.
      { ...filters, ioc: { ...NO_FILTERS.ioc, stealer: filters.ioc.stealer, fullBin: filters.ioc.fullBin } }
    : { ...filters, deep: NO_FILTERS.deep };

/** The `daterange` the web's date picker sends, "YYYY-MM-DD,YYYY-MM-DD" ending today, or "" for any time. */
export function toDateRange(range: DateRange, today = new Date()): string {
  const days = DATE_RANGES.find((option) => option.value === range)?.days ?? 0;
  if (!days) return '';
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return `${toDay(from)},${toDay(today)}`;
}
