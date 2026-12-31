/**
 * A whole number with commas, as in 12,345. `toLocaleString` writes the same but takes about 3 ms a call on
 * Android, too slow for counts that change while something loads.
 */
export const formatCount = (value: number): string => String(value).replace(/\B(?=(\d{3})+$)/g, ',');
