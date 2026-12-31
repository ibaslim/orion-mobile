import type { SearchSection } from '@/hooks/use-consolidated-search';

/** A count with its thousands grouped (28,257), the same everywhere. */
export const groupThousands = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The count a section can honestly show: the server gives pages, not totals. */
export function sectionCount(section: SearchSection): string {
  if (section.total !== undefined) return groupThousands(Math.max(section.total, section.results.length));
  const loaded = groupThousands(section.results.length);
  return section.page < section.pageCount ? `${loaded}+` : loaded;
}
