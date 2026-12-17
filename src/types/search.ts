/**
 * Consolidated search (spec §4), typed from a real response: the API documentation's example
 * (`total`, `results`, `doc_id`) doesn't match what the server sends.
 */
import type { PasswordScheme } from '@/constants/search-filters';

/** What a search asks for. services/search builds each endpoint's body from it and the tab's filters. */
export interface ConsolidatedSearchRequest {
  q: string;
  page?: number;
}

/** The section keys the server returns, one per search index. */
export type SearchSectionKey =
  | 'generic_model'
  | 'leak_model'
  | 'market_model'
  | 'defacement_model'
  | 'social_model'
  | 'exploit_model'
  | 'apt_model'
  | 'malware_model'
  | 'news_model'
  | 'tracking_model'
  | 'stealer_model'
  | 'chat_model'
  /** IOC's Threats tab (POST /api/search/consolidated/ioc): ranked records from every index, each with its `rank_index`. */
  | 'threat_model';

/**
 * One result as the server sends it. Fields vary by section and most can be null or missing; only
 * the ones the cards read are listed. Records can be very large (full posts, comment threads).
 */
export interface RawSearchResult {
  m_hash?: string | null;
  m_title?: string | null;
  m_content?: string | null;
  m_url?: string | null;
  m_sender_name?: string | null;
  m_team?: string | null;
  m_network?: string | null;
  m_platform?: string[] | null;
  m_content_type?: string[] | null;
  m_ioc_type?: string[] | null;
  m_date?: string | null;
  m_message_date?: string | null;
  m_creation_date?: string | null;

  // Stealer-log records (IOC search). `type: "c"` / `"combo"` is one leaked login; other types are
  // file-level records with their own fields.
  type?: string | null;
  /** The original line from the log, e.g. "abc@abc.com:password". */
  raw?: string | null;
  /** Where it was collected, e.g. a Telegram group's name. */
  channel?: string | null;
  file_name?: string | null;
  date?: string | null;
  email?: string[] | null;
  username?: string[] | null;
  password?: string | null;
  hash?: string | null;
  m_sub_host?: string | null;
  [field: string]: unknown;
}

/** IOC search body, as the web app's IOC tab sends it to /api/search/stealer/ioc. */
export interface StealerIocRequest {
  /** What the user typed. */
  q: string;
  page: number;
  matchtype: 'or';
  /** Field syntax: "m_search_all:jon", "m_domain:jon.com && m_email:jon@gmail.com". Left out to list every record. */
  ioc?: string;
  entity_filter: Record<string, string[]>;
  must: true;
  /** "YYYY-MM-DD,YYYY-MM-DD"; left out for any time. */
  daterange?: string;
  /** Stealers only; left out when it asks for nothing. */
  password_schema?: PasswordScheme;
}

/** One section. There is no total: only the number of pages, sent as a decimal (e.g. 3.0 or 0.2). */
export interface RawSearchSection {
  Result: RawSearchResult[] | null;
  Suggestions: unknown;
  Page_Count: number;
  /** Sent by the IOC searches: how many records match in all. */
  Total_Hits?: number;
}

/** `null` for a section the server didn't search, e.g. stealer_model (meaning not confirmed yet). */
export type ConsolidatedSearchResponse = Partial<Record<SearchSectionKey, RawSearchSection | null>>;
