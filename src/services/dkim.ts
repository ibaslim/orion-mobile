import { ENDPOINTS } from '@/constants/endpoints';
import { runScan } from '@/services/scan-job';
import {
  isSelectorAnswer,
  readDomain,
  readEmail,
  readSelector,
  type DomainReport,
  type EmailReport,
  type SelectorCheck,
} from '@/utils/dkim';

const PATH = ENDPOINTS.lookup.dkim;

/** A domain's mail records, and the DKIM selectors known for it. */
export async function checkDomain(domain: string, signal: AbortSignal): Promise<DomainReport> {
  const { answer } = await runScan(PATH, { text: { domain, selector: '' } }, { signal });
  return readDomain(answer);
}

/** One selector's record. The answer has the domain's other records too. */
export async function checkSelector(
  domain: string,
  selector: string,
  signal: AbortSignal,
): Promise<{ report: DomainReport; check: SelectorCheck }> {
  const { answer } = await runScan(PATH, { text: { domain, selector } }, { signal, accepts: isSelectorAnswer });
  return { report: readDomain(answer), check: readSelector(answer) };
}

/** What an email's headers say about it. They are all that is sent: see `mailHeaders`. */
export async function checkEmail(headers: string, signal: AbortSignal): Promise<EmailReport> {
  const { answer } = await runScan(PATH, { text: { raw_email: headers } }, { signal });
  return readEmail(answer);
}
