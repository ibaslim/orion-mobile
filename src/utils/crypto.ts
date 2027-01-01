/**
 * Crypto Scanner: a Bitcoin wallet or transaction, from `/api/crypto/scan`. Written by Syed Ibrahim, then
 * checked against the live server in January 2027, which only takes Bitcoin.
 */
import { formatDay, timeLabel } from '@/utils/calendar';
import { sentence, type EntityFact } from '@/utils/entity';
import { formatCount } from '@/utils/numbers';

type Loose = Record<string, unknown>;

export type CryptoKind = 'wallet' | 'hash';

/**
 * An address and what it sent or received in a transaction, all its parts added up. Parts without an
 * address, such as a note attached to the payment, are added up as one with none.
 */
export type CryptoTransfer = { address?: string; amount?: string };

/** One of a wallet's latest transactions, from that wallet's side. */
export type WalletTransaction = {
  txid: string;
  direction: 'Received' | 'Sent';
  amount?: string;
  date?: string;
  confirmed: boolean;
};

/** Whether a wallet is on a sanctions or crime list. `unknown` when the server didn't say. */
export type Watchlist = {
  state: 'sanctioned' | 'listed' | 'clear' | 'unknown';
  /** How many lists were checked. */
  checked?: string;
  /** The lists it is on, and what for. */
  details: string[];
  /** Where those lists say so. */
  sources: string[];
};

export type CryptoWallet = {
  kind: 'wallet';
  id: string;
  facts: EntityFact[];
  watchlist: Watchlist;
  transactions: WalletTransaction[];
  /** How many it ever had, when `transactions` has only the latest. */
  total?: string;
  /** For the exports: the latest 500 at most. */
  transactionIds: string[];
};
export type CryptoTransaction = {
  kind: 'hash';
  id: string;
  facts: EntityFact[];
  /** Undefined when the server didn't say. */
  confirmed?: boolean;
  from: CryptoTransfer[];
  to: CryptoTransfer[];
  /** For the exports: too technical for the screen. */
  details: EntityFact[];
};
/** `missing`: nothing on the network under this address or hash. */
export type CryptoResult = CryptoWallet | CryptoTransaction | { kind: 'missing'; id: string };

const HASH = /^[a-f0-9]{64}$/;
/** The three kinds of Bitcoin address: 1…, 3… and bc1…. */
const WALLET = /^([13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-z0-9]{39,59})$/;
const ETHEREUM = /^0x([a-f0-9]{40}|[a-f0-9]{64})$/i;

/**
 * What to scan, from what was typed or pasted. A payment link or QR code has "bitcoin:" before the address
 * and an amount after it. Hashes and bc1 addresses mean the same in capitals, but the server tells them apart.
 */
export function toCryptoTarget(typed: string): string {
  const text = typed.trim().replace(/^bitcoin:/i, '').replace(/\?.*$/, '');
  return /^(bc1[a-z0-9]+|[a-f0-9]{64})$/i.test(text) ? text.toLowerCase() : text;
}

export const cryptoKind = (target: string): CryptoKind => (HASH.test(target) ? 'hash' : 'wallet');

/** Why this can't be scanned, before the server is asked. */
export function cryptoProblem(target: string): string | undefined {
  if (HASH.test(target) || WALLET.test(target)) return undefined;
  if (ETHEREUM.test(target)) return 'This looks like Ethereum. Only Bitcoin can be scanned.';
  return 'Enter a whole Bitcoin address or transaction hash.';
}

const record = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const records = (value: unknown): Loose[] => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const count = (value: unknown): string | undefined => {
  const whole = number(value);
  return whole === undefined ? undefined : formatCount(whole);
};

/** The server's amounts are in satoshi, Bitcoin's smallest unit. */
const SATOSHI = 100_000_000;

/** 54839 → "0.00054839 BTC". Never "5.4839e-4", which is how small numbers print by themselves. */
export function bitcoin(value: unknown): string | undefined {
  const satoshi = number(value);
  if (satoshi === undefined) return undefined;
  const [whole, part] = (Math.abs(satoshi) / SATOSHI).toFixed(8).split('.');
  const decimals = part.replace(/0+$/, '');
  return `${satoshi < 0 ? '−' : ''}${formatCount(Number(whole))}${decimals ? `.${decimals}` : ''} BTC`;
}

/** Seconds since 1970, as the server sends times. */
const dateOf = (value: unknown): Date | undefined => {
  const seconds = number(value);
  return seconds ? new Date(seconds * 1000) : undefined;
};
const dayOf = (value: unknown): string | undefined => {
  const date = dateOf(value);
  return date && formatDay(date);
};

/** Those the server has a value for. */
const known = (facts: [label: string, value: string | undefined][]): EntityFact[] =>
  facts.flatMap(([label, value]) => (value ? [{ label, value }] : []));

function toWatchlist(value: unknown): Watchlist {
  const list = record(value);
  const status = text(list.status);
  const on = texts(list.listed_on);
  const sources = texts(list.sources);
  const checked = count(list.lists_checked);
  if (list.sanctioned === true || on.length > 0 || /^(listed|sanctioned|flagged)$/i.test(status)) {
    // Said already, by "sanctioned".
    const reasons = texts(list.categories).filter((reason) => !/^sanctions?$/i.test(reason));
    return {
      state: list.sanctioned === true ? 'sanctioned' : 'listed',
      checked,
      details: [...new Set([...on, ...reasons.map(sentence)])],
      sources,
    };
  }
  // Only the server's own "not listed" counts: a failed or missing check must not read as clear.
  return { state: /^not listed$/i.test(status) ? 'clear' : 'unknown', checked, details: [], sources: [] };
}

/** One of a wallet's transactions: what the wallet got from it, less what it put in. */
function toWalletTransaction(raw: Loose, address: string): WalletTransaction[] {
  const txid = text(raw.txid);
  if (!txid) return [];
  const own = (item: Loose) => (text(item.scriptpubkey_address) === address ? (number(item.value) ?? 0) : 0);
  const spent = records(raw.vin).reduce((sum, { prevout }) => sum + own(record(prevout)), 0);
  const received = records(raw.vout).reduce((sum, item) => sum + own(item), 0);
  const { confirmed, block_time: time } = record(raw.status);
  return [
    {
      txid,
      direction: received >= spent ? 'Received' : 'Sent',
      amount: Array.isArray(raw.vin) && Array.isArray(raw.vout) ? bitcoin(Math.abs(received - spent)) : undefined,
      date: dayOf(time),
      confirmed: confirmed === true,
    },
  ];
}

function toWallet(raw: Loose, id: string): CryptoWallet {
  const balance = record(raw.balance);
  const counts = record(raw.transaction_count);
  // Its `is_active` is left out: it is false even for wallets used the day before.
  const stats = record(raw.statistics);
  const total = number(counts.total);
  // The server works the first use out from the latest 500 transactions: wrong for a wallet with more.
  const whole = total !== undefined && Array.isArray(raw.transaction_ids) && raw.transaction_ids.length >= total;
  const average = number(stats.avg_transaction_value);
  return {
    kind: 'wallet',
    id,
    watchlist: toWatchlist(raw.watchlist),
    facts: known([
      ['Balance', bitcoin(balance.confirmed)],
      ['Not confirmed yet', number(balance.unconfirmed) ? bitcoin(balance.unconfirmed) : undefined],
      ['Total received', bitcoin(raw.total_received)],
      ['Total sent', bitcoin(raw.total_sent)],
      ['Transactions', count(total)],
      // One transaction can pay a wallet several times, so these can add up to more.
      ['Payments received', count(counts.received)],
      ['Payments sent', count(counts.sent)],
      // In bitcoin, unlike the others.
      ['Average received', average === undefined ? undefined : bitcoin(average * SATOSHI)],
      ['First used', whole ? dayOf(stats.first_seen) : undefined],
      ['Last used', dayOf(stats.last_seen)],
    ]),
    transactions: records(raw.recent_transactions).flatMap((item) => toWalletTransaction(item, id)),
    total: total !== undefined && total > records(raw.recent_transactions).length ? count(total) : undefined,
    transactionIds: texts(raw.transaction_ids),
  };
}

/** Each address once: a wallet often pays with many small parts (131 in one well-known transaction). */
function toTransfers(value: unknown): CryptoTransfer[] {
  const sums = new Map<string, number | undefined>();
  for (const item of records(value)) {
    // The server's word for none.
    const address = text(item.address).replace(/^unknown$/i, '');
    const amount = number(item.value_satoshi);
    sums.set(address, amount === undefined ? sums.get(address) : (sums.get(address) ?? 0) + amount);
  }
  return [...sums].map(([address, sum]) => ({ address: address || undefined, amount: bitcoin(sum) }));
}

function toTransaction(raw: Loose, id: string): CryptoTransaction {
  const status = record(raw.status_info);
  const amounts = record(raw.amounts);
  const details = record(raw.transaction_details);
  const size = count(details.size);
  return {
    kind: 'hash',
    id,
    confirmed: typeof status.confirmed === 'boolean' ? status.confirmed : undefined,
    facts: known([
      ['Date', timeLabel(dateOf(status.block_time)?.toISOString() ?? '')],
      ['Amount', bitcoin(amounts.total_output_satoshi)],
      ['Fee', bitcoin(amounts.fee_satoshi)],
      ['Total paid', bitcoin(amounts.total_input_satoshi)],
      ['Confirmations', count(status.confirmations)],
      ['Block', count(status.block_height)],
      ['Size', size && `${size} bytes`],
      ['Weight', count(details.weight)],
    ]),
    from: toTransfers(raw.inputs),
    to: toTransfers(raw.outputs),
    details: known([
      // Before they are added up by address.
      ['Inputs', count(raw.input_count)],
      ['Outputs', count(raw.output_count)],
      ['Version', count(details.version)],
      // A block's number or a time: not a count, so without commas.
      ['Lock time', number(details.locktime)?.toString()],
    ]),
  };
}

const resultOf = (answer: unknown): Loose => record(record(answer).result);

/** A scan that ended in an error of its own: `readCrypto` says it in better words. */
export const isCryptoError = (answer: unknown): boolean => text(resultOf(answer).status) === 'error';

/** Throws when the answer is neither a wallet nor a transaction, nor "not found": it must not look like one. */
export function readCrypto(answer: unknown, target: string): CryptoResult {
  const raw = resultOf(answer);
  const status = text(raw.status);
  if (status === 'not_found') return { kind: 'missing', id: target };
  const problem = text(raw.error_message);
  if (/only bitcoin/i.test(problem)) throw new Error('Only Bitcoin can be scanned.');
  // Its own words are a crash's ("argument of type 'NoneType' is not iterable").
  if (status === 'error' && cryptoKind(target) === 'hash') {
    throw new Error('The server couldn’t read this transaction. That happens with mining rewards, which have no sender.');
  }
  if (status !== 'error') {
    const txid = text(raw.txid);
    if (txid) return toTransaction(raw, txid);
    const address = text(raw.address);
    if (address) return toWallet(raw, address);
  }
  throw new Error('The scan didn’t finish. Try again.');
}

export const WATCHLIST_LABELS: Record<Watchlist['state'], string> = {
  sanctioned: 'Sanctioned',
  listed: 'On a watchlist',
  clear: 'Not on a watchlist',
  unknown: 'Watchlists not checked',
};

export const NO_ADDRESS = 'No address';

/** The lists in `toCryptoExport`, which its exports show whole, and their titles. */
export const CRYPTO_LISTS = {
  from: 'From',
  to: 'To',
  latest_transactions: 'Latest transactions',
  transaction_ids: 'Transaction IDs',
};

/** The result as one flat record, for its exports. */
export function toCryptoExport(result: CryptoWallet | CryptoTransaction): Record<string, unknown> {
  const flat = (facts: EntityFact[]) =>
    Object.fromEntries(facts.map(({ label, value }) => [label.toLowerCase().replace(/ /g, '_'), value]));
  const facts = flat(result.facts);
  if (result.kind === 'wallet') {
    const { watchlist, transactions } = result;
    return {
      network: 'Bitcoin',
      address: result.id,
      watchlist: WATCHLIST_LABELS[watchlist.state],
      listed_on: watchlist.details.join(', ') || undefined,
      watchlist_sources: watchlist.sources.length ? watchlist.sources : undefined,
      lists_checked: watchlist.checked,
      ...facts,
      latest_transactions: transactions.map(({ txid, direction, amount, date, confirmed }) =>
        [date, `${direction} ${amount ?? ''}`.trim(), txid, confirmed ? '' : 'not confirmed yet'].filter(Boolean).join(' - '),
      ),
      transaction_ids: result.transactionIds,
    };
  }
  const lines = (transfers: CryptoTransfer[]) =>
    transfers.map(({ address, amount }) => [address ?? NO_ADDRESS, amount].filter(Boolean).join(' - '));
  return {
    network: 'Bitcoin',
    transaction: result.id,
    status: result.confirmed === undefined ? undefined : result.confirmed ? 'Confirmed' : 'Not confirmed yet',
    ...facts,
    ...flat(result.details),
    from: lines(result.from),
    to: lines(result.to),
  };
}
