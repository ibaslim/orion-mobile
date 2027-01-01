import { ENDPOINTS } from '@/constants/endpoints';
import { asRecord, runScan, type ScanOptions } from '@/services/scan-job';
import { cryptoKind, toCryptoResult } from '@/utils/crypto';

/** The server itself waits up to two minutes for its scanner before answering. */
const TIMEOUT_MS = 125_000;

/** One wallet or transaction. */
export const scanCrypto = (target: string, options: ScanOptions = {}) =>
  runScan({
    ...options,
    endpoint: ENDPOINTS.lookup.crypto,
    body: { text: { [cryptoKind(target) ?? 'wallet']: target } },
    read: (response) => toCryptoResult(asRecord(response.result)),
    failedMessage: 'The scan failed. Check the address or hash and try again.',
    timeoutMs: TIMEOUT_MS,
  });
