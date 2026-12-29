/** One figure from `GET /api/insight`. Changes arrive as text ("+0.75%"), or null when not tracked. */
export type InsightMetric = {
  value: string | number;
  changeDaily: string | null;
  changeWeekly: string | null;
};

/** The indexes the insight endpoint counts, under the server's own keys. */
export type InsightGroup = 'general' | 'leak' | 'defacement';

/** Figures by the server's metric key. A metric the server left out is missing. */
export type Insights = Record<InsightGroup, Partial<Record<string, InsightMetric>>>;

/** How many records name a country. `code` is its two-letter ISO code, in lower case. */
export type CountryCount = { code: string; count: number };

/** One category of the country map, e.g. leaks: its countries, most records first. */
export type CountryLayer = {
  /** The server's category key, also sent when asking for a country's reports. */
  key: string;
  label: string;
  /** The days it covers, as "YYYY-MM-DD,YYYY-MM-DD"; empty when the server didn't say. */
  range: string;
  countries: readonly CountryCount[];
};

/** What Home shows. `days` is how far back the country figures look. */
export type HomeInsights = { metrics: Insights; layers: readonly CountryLayer[]; days: number | null };

/** A record behind a country's figure. */
export type CountryReport = {
  id: string;
  title: string;
  company: string;
  team: string;
  network: string;
  domains: readonly string[];
};
