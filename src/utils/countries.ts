import COUNTRIES from '@/constants/countries.json';

/**
 * Country names as the server writes them ("Iran, Islamic Republic of", "USA", "DE") read into two-letter
 * ISO codes, by the web's rules (country-normalization.util.ts). The names in countries.json come from
 * the package the web uses, i18n-iso-countries 7.14 (MIT); the shown names are shortened, and a few
 * spellings the server sends ("Viet Nam") are added.
 */
const NAMES: Partial<Record<string, string>> = COUNTRIES.names;

/** Lower case, without accents or doubled spaces, as the aliases in countries.json are written. */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const CODES = new Map<string, string>([
  ...Object.entries(COUNTRIES.aliases),
  ...Object.entries(COUNTRIES.names).map(([code, name]): [string, string] => [fold(name), code]),
  ...Object.keys(COUNTRIES.names).map((code): [string, string] => [code, code]),
]);

/** The country a text names as a whole: "Paris, France" is none. */
export const readCountry = (value: string): string | undefined => CODES.get(fold(value));

/** The countries a record names, each once. Anything that isn't a country (a city, "Special") is left out. */
export function readCountries(value: unknown): Set<string> {
  const codes = new Set<string>();
  for (const entry of Array.isArray(value) ? value : [value]) {
    if (typeof entry !== 'string') continue;
    const whole = readCountry(entry);
    // Several in one text are split, but only when the whole isn't a name that holds a comma itself.
    for (const code of whole ? [whole] : entry.split(/[,;|]/).map(readCountry)) if (code) codes.add(code);
  }
  return codes;
}

export const countryName = (code: string) => NAMES[code] ?? code.toUpperCase();
