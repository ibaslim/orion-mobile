/** The Entity Lookup modules that are built, with their names: in the menu, on their screens and in exports. */
export const LOOKUP_TITLES = {
  wanted: 'Wanted List',
  software: 'Software Scanner',
  lookalike: 'Lookalike Scanner',
} as const;

/** The ones that answer with a single result instead of records, each with a screen of its own. */
export const CHECK_TITLES = {
  dkim: 'DKIM Checker',
  'text-analysis': 'Text Analysis',
  crypto: 'Crypto Scanner',
} as const;

export type LookupKey = keyof typeof LOOKUP_TITLES;

export type CheckKey = keyof typeof CHECK_TITLES;

export const isLookupKey = (value: unknown): value is LookupKey =>
  typeof value === 'string' && Object.hasOwn(LOOKUP_TITLES, value);

/** From any Entity Lookup module: these have no report on the server. */
export const isFromLookup = (value: string): value is LookupKey | CheckKey =>
  isLookupKey(value) || Object.hasOwn(CHECK_TITLES, value);
