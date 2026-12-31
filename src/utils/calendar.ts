/**
 * Calendar maths for the date range picker, ported from the web app's date picker
 * (shared/partials/filters/date-picker in OrionIntelligence-web). Every date is a local calendar day
 * at midnight.
 */

/** A local calendar day as YYYY-MM-DD. */
export function toDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** YYYY-MM-DD back to a local day, or null when it isn't one. */
export function parseDay(value?: string): Date | null {
  const [y, m, d] = (value ?? '').trim().split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** A day as people read it: "3 Dec 2026". */
export const formatDay = (date: Date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** "31 Dec 2026, 15:10". */
export function timeLabel(value: string): string | undefined {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${formatDay(date)}, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

/** A "from,to" range as people read it: "3 Nov – 10 Dec 2026", or one day when both ends match. */
export function rangeLabel(daterange: string): string {
  const [from, to] = daterange.split(',').map(parseDay);
  if (!from || !to) return daterange;
  if (sameDay(from, to)) return formatDay(from);
  const start =
    from.getFullYear() === to.getFullYear()
      ? from.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
      : formatDay(from);
  return `${start} – ${formatDay(to)}`;
}

export type CalendarCell = { date: Date; inMonth: boolean; key: string };

/** Six weeks from the Sunday on or before the 1st: always 42 cells, so the grid never changes height. */
export function monthCells(year: number, month: number): CalendarCell[] {
  const offset = new Date(year, month, 1).getDay();
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(year, month, 1 - offset + index);
    return { date, inMonth: date.getMonth() === month, key: toDay(date) };
  });
}

/** A "from,to" range read back into days; a later start than end becomes one day, a future day becomes today. */
export function parseRange(value: string, today = startOfDay(new Date())): { from: Date | null; to: Date | null } {
  const clamp = (date: Date | null) => (date && date > today ? today : date);
  const [start, end] = value.split(',');
  const from = clamp(parseDay(start));
  let to = clamp(parseDay(end));
  if (from && to && to < from) to = from;
  return { from, to };
}
