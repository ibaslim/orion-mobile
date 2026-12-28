import type { InsightGroup } from '@/types/insights';

type Metric = { key: string; label: string };

export type InsightSection = {
  group: InsightGroup;
  title: string;
  /** Counts drawn with a bar: their share of the index's documents. */
  coverage: readonly Metric[];
  /** Counts with their daily and weekly change. */
  counts: readonly Metric[];
  /** Values that have no change: dates, names, scores. */
  facts: readonly Metric[];
};

/** The country map's categories, in the order the web shows them. Those without records are skipped. */
export const COUNTRY_LAYERS: readonly { key: string; label: string }[] = [
  { key: 'strategic', label: 'Strategic' },
  { key: 'leaks', label: 'Leaks' },
  { key: 'news', label: 'News' },
  { key: 'tracking', label: 'Tracking' },
  { key: 'exploit', label: 'Exploits' },
  { key: 'actors', label: 'Actors' },
  { key: 'malware', label: 'Malware' },
  { key: 'compromised', label: 'Compromised' },
  { key: 'defacement', label: 'Compromise Monitoring' },
  { key: 'social', label: 'Social' },
  { key: 'chat', label: 'Chat' },
];

/**
 * Every figure the server has for each source, shown when it is opened from Home, with the web's names. The keys are the
 * server's; a few don't match their meaning (leak `unique_base_urls` is Actor coverage, defacement
 * `common_server` is Top actor). `document_count` heads every section.
 */
export const INSIGHT_SECTIONS: readonly InsightSection[] = [
  {
    group: 'general',
    title: 'General',
    coverage: [
      { key: 'languages_tagged', label: 'Languages tagged' },
      { key: 'organizations_tagged', label: 'Organizations tagged' },
      { key: 'countries_tagged', label: 'Countries tagged' },
    ],
    counts: [
      { key: 'url_document_count', label: 'Indexed URLs' },
      { key: 'archive_document_count', label: 'Known domains' },
      { key: 'updated_5_days_ago', label: 'Updated 5 days ago' },
      { key: 'updated_9_days_ago', label: 'Updated 9 days ago' },
    ],
    facts: [
      { key: 'most_recent', label: 'Most recent' },
      { key: 'oldest_update', label: 'Oldest update' },
      { key: 'common_types', label: 'Common type' },
      { key: 'average_score', label: 'Average score' },
    ],
  },
  {
    group: 'leak',
    title: 'Leak',
    coverage: [{ key: 'countries_tagged', label: 'Countries tagged' }],
    counts: [
      { key: 'url_document_count', label: 'Victim records' },
      { key: 'unique_base_urls', label: 'Actor coverage' },
      { key: 'updated_5_days_ago', label: 'Updated 5 days ago' },
      { key: 'updated_9_days_ago', label: 'Updated 9 days ago' },
    ],
    facts: [
      { key: 'most_recent', label: 'Most recent' },
      { key: 'oldest_update', label: 'Oldest update' },
    ],
  },
  {
    group: 'defacement',
    title: 'Defacement',
    coverage: [],
    counts: [{ key: 'updated_5_days_ago', label: 'Updated 5 days ago' }],
    facts: [
      { key: 'top_team', label: 'Top team' },
      { key: 'common_server', label: 'Top actor' },
    ],
  },
];
