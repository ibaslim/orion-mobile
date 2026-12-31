/** The Entity Lookup modules that are built, with their names: in the menu, on their screens and in exports. */
export const LOOKUP_TITLES = {
  wanted: 'Wanted List',
  software: 'Software Scanner',
} as const;

export type LookupKey = keyof typeof LOOKUP_TITLES;

export const isLookupKey = (value: unknown): value is LookupKey =>
  typeof value === 'string' && Object.hasOwn(LOOKUP_TITLES, value);
