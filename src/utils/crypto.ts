/** Crypto Scanner results as the app shows them, from the server's `/api/crypto/scan`. */
import { formatDay } from '@/utils/calendar';
import type { EntityFact } from '@/utils/entity';

export type RawCrypto = Record<string, unknown>;
export type CryptoKind = 'wallet' | 'hash';

/** An address and how much it sent or received. */
export type CryptoTransfer = { address: string; amount?: string };

/** One of a wallet's recent transactions, from that wallet's side. */
export type WalletTransaction = {
  txid: string;
  direction: 'Received' | 'Sent';
  amount?: string;
  date?: string;
  confirmed: boolean;
};

/** Whether a wallet is on a sanctions, crime or risk list. `unknown` when the server didn't say. */
export type Watchlist = { state: 'listed' | 'clear' | 'unknown'; label: string; details: string[] };

type Shared = { id: string; network: string; facts: EntityFact[]; raw: RawCrypto };
export type CryptoWallet = Shared & {
  kind: 'wallet';
  active?: boolean;
  watchlist: Watchlist;
  transactions: WalletTransaction[];
};
export type CryptoTransaction = Shared & {
  kind: 'hash';
  confirmed?: boolean;
  inputs: CryptoTransfer[];
  outputs: CryptoTransfer[];
};
export type CryptoResult = CryptoWallet | CryptoTransaction;

/** What the text is, by the web's rules (`cryptoTextValid`), or null when it can't be scanned. */
export function cryptoKind(text: string): CryptoKind | null {
  if (/^(0x)?[a-f0-9]{64}$/i.test(text)) return 'hash';
  const wallet =
    /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(text) || // Bitcoin, the older kinds
    /^bc1[a-z0-9]{39,59}$/i.test(text) || // Bitcoin, SegWit: a QR code can hold it in capitals
    /^0x[a-f0-9]{40}$/i.test(text); // Ethereum
  return wallet ? 'wallet' : null;
}

export const isCryptoTarget = (text: string) => cryptoKind(text) !== null;

const record = (value: unknown): RawCrypto =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as RawCrypto) : {};
const records = (value: unknown): RawCrypto[] => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const number = (value: unknown): number | undefined => {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : undefined;
};
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const count = (value: unknown): string | undefined =>
  number(value)?.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const SATOSHI = 100_000_000;

/** 54839 → "0.00054839 BTC". Never "5.4839e-4", which is how small numbers print by themselves. */
export function bitcoin(satoshi: number): string {
  const [whole, part] = (Math.abs(satoshi) / SATOSHI).toFixed(8).split('.');
  const decimals = part.replace(/0+$/, '');
  return `${satoshi < 0 ? '−' : ''}${count(whole)}${decimals ? `.${decimals}` : ''} BTC`;
}

/** An amount in the network's smallest unit. Only Bitcoin's unit is known, so others stay plain numbers. */
function amountOf(value: unknown, network: string): string | undefined {
  const amount = number(value);
  if (amount === undefined) return undefined;
  return network === 'Bitcoin' ? bitcoin(amount) : count(amount);
}

/** Seconds since 1970, as the server sends times. */
function dateOf(value: unknown, withTime = false): string | undefined {
  const seconds = number(value);
  if (!seconds) return undefined;
  const date = new Date(seconds * 1000);
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return withTime ? `${formatDay(date)}, ${time}` : formatDay(date);
}

const known = (facts: [string, string | undefined][]): EntityFact[] =>
  facts.flatMap(([label, value]) => (value ? [{ label, value }] : []));

function toWatchlist(value: unknown): Watchlist {
  const list = record(value);
  const status = text(list.status);
  const on = texts(list.listed_on);
  if (list.sanctioned === true || on.length > 0 || /^(listed|sanctioned|flagged)$/i.test(status)) {
    return {
      state: 'listed',
      label: list.sanctioned === true ? 'Sanctioned' : 'Listed',
      details: [...new Set([...on, ...texts(list.names), ...texts(list.categories)])],
    };
  }
  // Only the server's own "not listed" counts: a failed or missing check must not read as clear.
  if (/^(not listed|clear|clean)$/i.test(status)) {
    return { state: 'clear', label: 'Not listed', details: [] };
  }
  return { state: 'unknown', label: 'Not checked', details: [] };
}

/** A recent transaction from the wallet's side: what it got back less what it put in. */
function toWalletTransaction(raw: RawCrypto, address: string, network: string): WalletTransaction | undefined {
  const txid = text(raw.txid);
  if (!txid) return undefined;
  const own = (item: RawCrypto) =>
    text(item.scriptpubkey_address).toLowerCase() === address.toLowerCase() ? (number(item.value) ?? 0) : 0;
  const spent = records(raw.vin).reduce((sum, item) => sum + own(record(item.prevout)), 0);
  const received = records(raw.vout).reduce((sum, item) => sum + own(item), 0);
  const status = record(raw.status);
  const known = Array.isArray(raw.vin) && Array.isArray(raw.vout);
  return {
    txid,
    direction: received >= spent ? 'Received' : 'Sent',
    amount: known ? amountOf(Math.abs(received - spent), network) : undefined,
    date: dateOf(status.block_time),
    confirmed: status.confirmed === true,
  };
}

/** How the scan went, as the web lists it last. */
const scanFacts = (raw: RawCrypto): [string, string | undefined][] => [
  ['Scan status', capital(text(raw.status))],
  ['Query type', capital(text(raw.query_type).replace(/_/g, ' '))],
  ['Detected network', capital(text(raw.detected_network))],
];

function toWallet(raw: RawCrypto, id: string, network: string): CryptoWallet {
  const balance = record(raw.balance);
  const counts = record(raw.transaction_count);
  const stats = record(raw.statistics);
  const average = number(stats.avg_transaction_value);
  const checks = record(raw.watchlist);
  const watchlist = toWatchlist(raw.watchlist);
  const active = typeof stats.is_active === 'boolean' ? stats.is_active : undefined;
  return {
    kind: 'wallet',
    id,
    network,
    raw,
    active,
    watchlist,
    facts: known([
      ['Watchlist', watchlist.state === 'listed' ? 'Listed' : watchlist.label],
      // Without a finished check, "No" would read as cleared.
      ['Sanctioned', watchlist.state === 'unknown' ? undefined : checks.sanctioned === true ? 'Yes' : 'No'],
      ['Lists checked', count(checks.lists_checked)],
      ['Network', network],
      ['Balance', amountOf(balance.confirmed, network)],
      ['Unconfirmed balance', amountOf(balance.unconfirmed, network)],
      ['Total received', amountOf(raw.total_received, network)],
      ['Total sent', amountOf(raw.total_sent, network)],
      ['Transactions', count(counts.total)],
      ['Received transactions', count(counts.received)],
      ['Sent transactions', count(counts.sent)],
      // Already in BTC, unlike the others.
      ['Average transaction', average !== undefined && network === 'Bitcoin' ? bitcoin(average * SATOSHI) : undefined],
      ['First seen', dateOf(stats.first_seen)],
      ['Last seen', dateOf(stats.last_seen)],
      ['Activity', active === undefined ? undefined : active ? 'Active' : 'Inactive'],
      ...scanFacts(raw),
    ]),
    transactions: records(raw.recent_transactions).flatMap((item) => toWalletTransaction(item, id, network) ?? []),
  };
}

function toTransaction(raw: RawCrypto, id: string, network: string): CryptoTransaction {
  const status = record(raw.status_info);
  const amounts = record(raw.amounts);
  const details = record(raw.transaction_details);
  const confirmed = typeof status.confirmed === 'boolean' ? status.confirmed : undefined;
  const size = count(details.size);
  const transfers = (value: unknown): CryptoTransfer[] =>
    records(value).flatMap((item) => {
      const address = text(item.address);
      return address ? [{ address, amount: amountOf(item.value_satoshi, network) }] : [];
    });
  return {
    kind: 'hash',
    id,
    network,
    raw,
    confirmed,
    facts: known([
      ['Status', confirmed === undefined ? undefined : confirmed ? 'Confirmed' : 'Unconfirmed'],
      ['Confirmations', count(status.confirmations)],
      ['Date', dateOf(status.block_time, true)],
      ['Block', count(status.block_height)],
      ['Total input', amountOf(amounts.total_input_satoshi, network)],
      ['Total output', amountOf(amounts.total_output_satoshi, network)],
      ['Fee', amountOf(amounts.fee_satoshi, network)],
      ['Size', size && `${size} bytes`],
      ['Weight', count(details.weight)],
      ...scanFacts(raw),
    ]),
    inputs: transfers(raw.inputs),
    outputs: transfers(raw.outputs),
  };
}

/** A finished scan's `result`, or null when it describes neither a wallet nor a transaction. */
export function toCryptoResult(raw: RawCrypto): CryptoResult | null {
  const network = capital(text(raw.network) || text(raw.detected_network)) || 'Unknown network';
  const txid = text(raw.txid);
  if (txid) return toTransaction(raw, txid, network);
  const address = text(raw.address);
  return address ? toWallet(raw, address, network) : null;
}
