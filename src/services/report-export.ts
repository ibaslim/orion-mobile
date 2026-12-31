/**
 * Exports a report as a PDF, JSON or CSV file, as the web's Export Report dialog. Files are made in
 * the cache, then shared or saved by the user. Reports can hold leaked data, so only the latest export
 * is kept, and it is deleted when the signed-in area opens or closes (`clearExports`).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { ENDPOINTS } from '@/constants/endpoints';
import { api, isApiError } from '@/services/api';
import { getAppSettings } from '@/services/app-settings';
import { toast } from '@/services/toast';
import { isFromLookup } from '@/types/lookup';
import {
  exportName,
  exportRecord,
  PDF_MARGIN,
  toReportCsv,
  toReportHtml,
  withTenant,
  type ExportFormat,
  type ReportSource,
} from '@/utils/report-export';

/** A made export, waiting to be shared or saved. */
export type ExportFile = { uri: string; name: string; mimeType: string; uti: string };

const FORMATS: Record<ExportFormat, { mimeType: string; uti: string }> = {
  pdf: { mimeType: 'application/pdf', uti: 'com.adobe.pdf' },
  json: { mimeType: 'application/json', uti: 'public.json' },
  csv: { mimeType: 'text/csv', uti: 'public.comma-separated-values-text' },
};

/** A4, in points. */
const PAGE = { width: 595, height: 842 };
const MARGINS = { top: PDF_MARGIN, right: PDF_MARGIN, bottom: PDF_MARGIN, left: PDF_MARGIN };

const exportsFolder = () => new Directory(Paths.cache, 'exports');

/** Deletes every export still on the device. */
export function clearExports() {
  if (Platform.OS === 'web') return;
  try {
    const folder = exportsFolder();
    if (folder.exists) folder.delete();
  } catch (error) {
    console.warn('Could not delete the exported reports.', error);
  }
}

/**
 * The JSON export: the record's STIX bundle, as on the web (`GET /api/search/<type>/stix/<id>`), or
 * the record itself when the server has no bundle for it.
 */
async function jsonExport(source: ReportSource, signal: AbortSignal) {
  // The server makes no STIX bundle for these.
  if (isFromLookup(source.type)) return { data: exportRecord(source), stix: false };
  try {
    const path = `${ENDPOINTS.search.report}/${source.type}/stix/${encodeURIComponent(source.id)}`;
    const data = await api.get<unknown>(path, { signal });
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return { data: data as Record<string, unknown>, stix: true };
    }
  } catch (error) {
    // Not offered for this record. Anything else (offline, no access, a server fault) is a real failure.
    const missing =
      isApiError(error) && error.kind === 'http' && ['BAD_REQUEST', 'NOT_FOUND', 'VALIDATION'].includes(error.code);
    if (!missing) throw error;
  }
  return { data: exportRecord(source), stix: false };
}

/**
 * Makes the file for one format. In a browser there is no file to hand over: it is downloaded (a PDF
 * opens the print dialog) and the result is null.
 */
export async function createExport(
  format: ExportFormat,
  source: ReportSource,
  title: string,
  signal: AbortSignal,
): Promise<ExportFile | null> {
  const web = Platform.OS === 'web';
  const { appName } = await getAppSettings();
  const { mimeType, uti } = FORMATS[format];
  let name = exportName(source);
  let text = '';
  let pdf: File | null = null;

  if (format === 'pdf') {
    const html = toReportHtml(source, { title, appName, pageMargin: Platform.OS !== 'ios' });
    if (web) {
      if (!signal.aborted) printInBrowser(html);
      return null;
    }
    pdf = new File((await Print.printToFileAsync({ html, ...PAGE, margins: MARGINS })).uri);
  } else if (format === 'json') {
    const { data, stix } = await jsonExport(source, signal);
    if (stix) name += '-stix';
    text = JSON.stringify(withTenant(data, appName), null, 2);
  } else {
    text = toReportCsv(source, appName);
  }
  name += `.${format}`;

  if (web) {
    if (!signal.aborted) downloadInBrowser(text, name, mimeType);
    return null;
  }

  clearExports();
  const folder = exportsFolder();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  if (pdf) await pdf.move(file);
  else await file.write(text);
  return { uri: file.uri, name, mimeType, uti };
}

/** Opens the system share sheet, which on iOS can also save to Files and print. */
export async function shareExport({ uri, mimeType, uti }: ExportFile) {
  try {
    await Sharing.shareAsync(uri, { mimeType, UTI: uti, dialogTitle: 'Share report' });
  } catch {
    toast.failure('Couldn’t share the report');
  }
}

/** Android: saves a copy in a folder the user picks (its share sheet often has no way to save). */
export async function saveExport({ uri, name, mimeType }: ExportFile) {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    return; // Closed without picking one.
  }
  try {
    await folder.createFile(name, mimeType).write(await new File(uri).bytes());
    toast.success('Report saved');
  } catch {
    toast.failure('Couldn’t save the report there');
  }
}

function downloadInBrowser(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Prints the report from a hidden frame: expo-print would print the app's own page. */
function printInBrowser(html: string) {
  const frame = document.createElement('iframe');
  frame.style.display = 'none';
  frame.srcdoc = html;
  frame.onload = () => {
    const page = frame.contentWindow;
    if (!page) return;
    page.onafterprint = () => frame.remove();
    page.print();
  };
  document.body.appendChild(frame);
}
