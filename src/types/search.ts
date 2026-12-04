/**
 * The spec lists the search paths but not their schemas. This shape is a
 * placeholder: confirm it against the backend (or the web app's calls) and
 * add response types before building UI on it.
 */
export interface ConsolidatedSearchRequest {
  query: string;
  /** Module filters, pagination, sort: shape to be confirmed with the backend. */
  [key: string]: unknown;
}
