import { ENDPOINTS } from '@/constants/endpoints';
import { api } from '@/services/api';
import { readTextReport, withWholeLinks, type TextReport } from '@/utils/text-analysis';

/** Whether a message looks like spam, and whether its links are harmful. */
export async function analyzeText(text: string, signal: AbortSignal): Promise<TextReport> {
  const body = { text: withWholeLinks(text), job_id: String(Date.now()) };
  return readTextReport(await api.post<unknown>(ENDPOINTS.lookup.text, body, { signal }));
}
