/**
 * The contents of a report's exports (the web's `report-header` and `ReportExportService`). Plain
 * functions: `services/report-export.ts` fetches, writes and shares the files.
 */
import type { RawReport, ReportType } from '@/services/report';
import { CHECK_TITLES, isFromLookup, LOOKUP_TITLES, type CheckKey, type LookupKey } from '@/types/lookup';
import { fieldText, joined, keyLabel } from '@/utils/report';

/** What can be exported: every report, and Entity Lookup's records, which have no report on the server. */
export type ExportType = ReportType | LookupKey | CheckKey;

/** The report an export is made from. */
export type ReportSource = {
  type: ExportType;
  id: string;
  raw: RawReport;
  /** Several records in one export: a CSV line and a PDF row each, named by their first value. */
  list?: { title: string; rows: Record<string, string>[] };
  /** Long lists in `raw`, by field, and their titles: a PDF prints each whole, in a section of its own. */
  whole?: Record<string, string>;
};

export type ExportFormat = 'pdf' | 'json' | 'csv';

/** The embedding is thousands of numbers that mean nothing outside the server. */
const isExported = ([key, value]: [string, unknown]) => key !== 'm_embedding' && value !== null && value !== undefined;

/** The address the web exports: the channel's for social and chat, else the page's. */
function addressOf({ type, raw }: ReportSource): string {
  if (type === 'social' || type === 'chat') return fieldText(raw.m_channel_url);
  if (isFromLookup(type)) return fieldText([raw.source_url ?? raw.m_app_url ?? raw.final_url].flat()[0]);
  return fieldText(raw.m_url) || fieldText(raw.m_source_url) || fieldText(raw.m_base_url);
}

/** The record as the web exports it: its own fields, with `url` and `content` added. */
export function exportRecord(source: ReportSource): Record<string, unknown> {
  const row = Object.fromEntries(Object.entries(source.raw).filter(isExported));
  const url = addressOf(source);
  if (url) row.url = url;
  if (source.raw.m_content) row.content = source.raw.m_content;
  return row;
}

/** A STIX bundle or a record with the tenant's name in it, under the key the web uses for each. */
export function withTenant(data: Record<string, unknown>, appName: string): Record<string, unknown> {
  return { ...data, [data.type === 'bundle' ? 'x_tenant_name' : 'tenant_name']: appName };
}

/**
 * A quoted CSV value. Text that a spreadsheet would run as a formula gets a leading apostrophe: the
 * records are scraped, so their text can be written by an attacker.
 */
function csvCell(value: unknown): string {
  const text = joined(value);
  const safe = typeof value !== 'number' && /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** One row under a header row, or one for each record of a list. Starts with a BOM, without which Excel misreads accents. */
export function toReportCsv(source: ReportSource, appName: string): string {
  const line = (cells: unknown[]) => cells.map(csvCell).join(',');
  if (source.list) {
    const { rows } = source.list;
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    return `\uFEFF${[columns, ...rows.map((row) => columns.map((column) => row[column] ?? ''))].map(line).join('\r\n')}\r\n`;
  }
  const entries = Object.entries({ tenant_name: appName, ...exportRecord(source) }).map(([key, value]) =>
    // One a line: with commas, 500 transaction IDs are too much for one of Excel's cells.
    source.whole && key in source.whole && Array.isArray(value) ? [key, value.join('\n')] : [key, value],
  );
  return `﻿${line(entries.map(([key]) => key))}\r\n${line(entries.map(([, value]) => value))}\r\n`;
}

/** A file name without its extension: "strategic-report-1a2b3c4d-2026-12-16". */
export function exportName({ type, id }: ReportSource, now = new Date()): string {
  const short = id.replace(/[^a-z0-9]+/gi, '').slice(0, 8);
  return [type, 'report', short, now.toISOString().slice(0, 10)].filter(Boolean).join('-').toLowerCase();
}

const TYPE_TITLES: Record<ExportType, string> = {
  social: 'Social',
  chat: 'Chat',
  breach: 'Data Breach',
  news: 'News Feed',
  strategic: 'General Intelligence',
  marketplace: 'Marketplace',
  exploit: 'Exploit',
  apt: 'Threat Actor',
  malware: 'Malware',
  defacement: 'Compromise Monitoring',
  ...LOOKUP_TITLES,
  ...CHECK_TITLES,
};

/** The web's "Metadata" table: a label and the fields it is read from, the first with a value winning. */
const METADATA: readonly [string, readonly string[]][] = [
  ['Country', ['m_location', 'm_country', 'location', 'country']],
  ['Scrap file', ['m_scrap_file', 'scrap_file']],
  ['Domain', ['m_domain', 'domain']],
  ['Language', ['m_language', 'language']],
  ['Currencies', ['m_currencies', 'currencies']],
  ['Hash', ['m_hash', 'hash']],
  ['Updated', ['m_update_date', 'update_date']],
  ['Created', ['m_creation_date', 'creation_date']],
];

/** Limits that keep a PDF readable and quick to lay out. The fields' limits are the web's. */
const PDF_CONTENT = 20_000;
const PDF_VALUE = 500;
const PDF_FIELDS = 40;

/** Everything in a record is untrusted text: nothing goes into the page without this. */
const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const clip = (value: string, limit: number) => (value.length > limit ? `${value.slice(0, limit)}…` : value);

type Row = [label: string, value: string];

const section = (title: string, body: string) => `<h2>${title}</h2>${body}`;

const table = (rows: Row[]) =>
  `<table>${rows
    .map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join('')}</table>`;

/** Print colours are the web PDF's: navy text, crimson section headings. */
const STYLE = `
* { box-sizing: border-box; }
body { margin: 0; font: 10pt/1.5 -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif; color: #253142; }
header { border-bottom: 2px solid #a52336; padding-bottom: 12px; }
.kind, .by { color: #667384; font-size: 9pt; }
h1 { margin: 4px 0; font-size: 18pt; line-height: 1.25; color: #15283f; overflow-wrap: anywhere; }
h2 { margin: 22px 0 6px; font-size: 12pt; color: #a52336; break-after: avoid; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
tr { break-inside: avoid; }
th, td { padding: 5px 8px; border-bottom: 1px solid #cdd4dc; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { width: 28%; padding-left: 0; font-weight: 600; color: #667384; }
td { white-space: pre-wrap; }
ol { margin: 0; padding-left: 32px; }
li { padding: 3px 0; overflow-wrap: anywhere; break-inside: avoid; }
.content { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.note { margin: 14px 0 0; font-size: 8.5pt; color: #667384; }
`;

/** The margin around each page, in points. iOS takes it from the print options, the others from the page. */
export const PDF_MARGIN = 40;

/**
 * The PDF as a web page, with the web's sections: Summary, Metadata, Content and Report details.
 * The web's screenshot and related-reports sections only say whether there are any, so they are left
 * out (the fields themselves are in Report details).
 */
export function toReportHtml(
  source: ReportSource,
  { title, appName, pageMargin }: { title: string; appName: string; pageMargin: boolean },
  now = new Date(),
): string {
  const { raw, type, id, list, whole = {} } = source;
  const content = typeof raw.m_content === 'string' ? fieldText(raw.m_content) : '';
  const metadata = METADATA.flatMap(([label, keys]): Row[] => {
    const value = keys.map((key) => joined(raw[key])).find(Boolean);
    return value ? [[label, clip(value, PDF_VALUE)]] : [];
  });
  const fields = Object.entries(raw)
    .filter(isExported)
    .filter(([key]) => key !== 'm_content' && !(key in whole))
    // A list's records have a section of their own.
    .filter(([, value]) => !list || !Array.isArray(value))
    .map(([key, value]): Row => [keyLabel(key), joined(value)])
    .filter(([, value]) => value);
  const details = fields.slice(0, PDF_FIELDS).map(([label, value]): Row => [label, clip(value, PDF_VALUE)]);
  const records = (list?.rows ?? []).map((row): Row => {
    const [[, name], ...rest] = Object.entries(row);
    return [name, rest.map(([label, value]) => `${label}: ${clip(value, PDF_VALUE)}`).join('\n')];
  });
  const lists = Object.entries(whole).flatMap(([key, name]) => {
    const items = [raw[key] ?? []].flat().map(fieldText).filter(Boolean);
    return items.length ? [{ title: `${name} (${items.length})`, items }] : [];
  });
  const cut =
    content.length > PDF_CONTENT || fields.length > PDF_FIELDS || fields.some(([, value]) => value.length > PDF_VALUE);
  const summary: Row[] = [
    ['Report ID', id],
    ['Source URL', addressOf(source) || '-'],
    ['Screenshot', fieldText(raw.m_screenshot) ? 'Available' : 'Not available'],
    ['Fields', String(fields.length + lists.length + (content ? 1 : 0))],
  ];

  return [
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>`,
    `<style>${STYLE}${pageMargin ? `@page { margin: ${PDF_MARGIN}pt; }` : ''}</style></head><body>`,
    `<header><div class="kind">${TYPE_TITLES[type]} report</div><h1>${escapeHtml(title)}</h1>`,
    `<div class="by">${escapeHtml(appName)}, ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC</div></header>`,
    section('Summary', table(summary)),
    metadata.length ? section('Metadata', table(metadata)) : '',
    content ? section('Content', `<p class="content">${escapeHtml(clip(content, PDF_CONTENT))}</p>`) : '',
    details.length ? section('Report details', table(details)) : '',
    list && records.length ? section(escapeHtml(list.title), table(records)) : '',
    ...lists.map(({ title: name, items }) =>
      section(escapeHtml(name), `<ol>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ol>`),
    ),
    cut ? '<p class="note">Some values are shortened here. The CSV export has the whole record.</p>' : '',
    '</body></html>',
  ].join('\n');
}
