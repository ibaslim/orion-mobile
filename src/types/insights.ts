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
