import {
  DATE_RANGES,
  NETWORKS,
  NO_FILTERS,
  PLATFORMS,
  type DateRange,
  type DeepFilters,
  type IocFilters,
  type SearchFilters,
} from '@/constants/search-filters';
import type { SearchMode } from '@/services/search';

const labelOf = <V extends string>(options: readonly { value: V; label: string }[], value: V) =>
  options.find((option) => option.value === value)?.label ?? value;

export type FilterChip = { id: string; label: string; /** The filters without this one. */ without: SearchFilters };

/** One chip per filter in use on this tab, each knowing how to remove itself. */
export function filterChips(filters: SearchFilters, mode: SearchMode): FilterChip[] {
  const chips: FilterChip[] = [];
  if (mode === 'ioc') {
    const ioc = filters.ioc;
    const set = (next: Partial<IocFilters>) => ({ ...filters, ioc: { ...ioc, ...next } });
    if (ioc.range !== 'any') chips.push({ id: 'range', label: labelOf(DATE_RANGES, ioc.range), without: set({ range: 'any' }) });
    return chips;
  }

  const deep = filters.deep;
  const set = (next: Partial<DeepFilters>) => ({ ...filters, deep: { ...deep, ...next } });
  if (deep.network !== 'all') chips.push({ id: 'network', label: labelOf(NETWORKS, deep.network), without: set({ network: 'all' }) });
  if (deep.range !== 'any') chips.push({ id: 'range', label: labelOf(DATE_RANGES, deep.range), without: set({ range: 'any' }) });
  if (deep.platform !== 'all') chips.push({ id: 'platform', label: labelOf(PLATFORMS, deep.platform), without: set({ platform: 'all' }) });
  return chips;
}

/** How many filters are set on this tab, for the badge on the filter button. */
export const filterCount = (filters: SearchFilters, mode: SearchMode) => filterChips(filters, mode).length;

/** This tab's filters back to none; the other tab's stay. */
export const clearFilters = (filters: SearchFilters, mode: SearchMode): SearchFilters =>
  mode === 'ioc'
    ? // The Stealers row isn't in the sheet, so clearing the sheet leaves it as it is.
      { ...filters, ioc: { ...NO_FILTERS.ioc, stealer: filters.ioc.stealer } }
    : { ...filters, deep: NO_FILTERS.deep };

/** A local calendar day as YYYY-MM-DD. */
function day(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The `daterange` the web's date picker sends, "YYYY-MM-DD,YYYY-MM-DD" ending today, or "" for any time. */
export function toDateRange(range: DateRange, today = new Date()): string {
  const days = DATE_RANGES.find((option) => option.value === range)?.days ?? 0;
  if (!days) return '';
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return `${day(from)},${day(today)}`;
}
