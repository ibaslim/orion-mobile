import { ENDPOINTS } from '@/constants/endpoints';
import { runScan, type ScanOptions } from '@/services/scan-job';
import { cryptoKind, isCryptoError, readCrypto, type CryptoResult } from '@/utils/crypto';

export type CryptoScan = { result: CryptoResult; scannedAt?: string };

/** One Bitcoin wallet or transaction. */
export async function scanCrypto(
  target: string,
  { signal, fresh, onEarlier }: Pick<ScanOptions, 'signal' | 'fresh' | 'onEarlier'>,
): Promise<CryptoScan> {
  const body = { text: { [cryptoKind(target)]: target } };
  const { answer, scannedAt } = await runScan(ENDPOINTS.lookup.crypto, body, {
    signal,
    fresh,
    onEarlier,
    accepts: isCryptoError,
  });
  return { result: readCrypto(answer, target), scannedAt };
}
