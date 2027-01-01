import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { EntityCardPlaceholder } from '@/components/entity/entity-card';
import { Card, FactRows, Title } from '@/components/entity/entity-parts';
import { copy } from '@/components/report/report-parts';
import { SearchError } from '@/components/search/search-status';
import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { NoResults } from '@/components/ui/no-results';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { ScanState } from '@/hooks/use-scan';
import type { CryptoResult, CryptoTransfer, WalletTransaction } from '@/utils/crypto';

const GREEN = 'bg-emerald-700 dark:bg-emerald-400';
const GREY = 'bg-slate-400';

/** Scans another address or transaction, on a screen above this one. */
const open = (target: string) => router.push({ pathname: '/crypto/[target]', params: { target } });

function Dot({ className }: { className: string }) {
  return <View className={`size-[7px] rounded-full ${className}`} />;
}

/** What was scanned: its kind and network, and the whole address or hash, which copies on tap. */
function Heading({ result }: { result: CryptoResult }) {
  const wallet = result.kind === 'wallet';
  const listed = wallet && result.watchlist.state === 'listed';
  const good = wallet ? result.active : result.confirmed;
  const name = wallet ? 'Wallet' : 'Transaction';
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${result.network}: ${result.id}`}
        accessibilityHint="Copies it"
        onPress={() => void copy(result.id, wallet ? 'Address' : 'Transaction hash')}
        className="gap-1.5 py-4 active:opacity-60">
        <View className="flex-row items-center gap-2">
          <Dot className={listed ? 'bg-danger' : good ? GREEN : GREY} />
          <Text className="flex-1 text-[13px] text-content-muted">{`${name} · ${result.network}`}</Text>
          <Icon icon={ICONS.copy} size={18} tone="muted" />
        </View>
        <Text className="text-[17px] font-bold leading-6 text-content">{result.id}</Text>
      </Pressable>
    </Card>
  );
}

/** A wallet on a sanctions or crime list: said before anything else. */
function ListedNotice({ label, details }: { label: string; details: string[] }) {
  return (
    <View accessibilityRole="alert" className="flex-row gap-3 rounded-2xl border border-danger bg-surface p-4">
      <Icon icon={ICONS.error} size={20} tone="danger" />
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-semibold text-danger">
          {label === 'Sanctioned' ? 'This wallet is sanctioned' : 'This wallet is on a watchlist'}
        </Text>
        {details.length ? <Text className="text-sm leading-5 text-content">{details.join(', ')}</Text> : null}
      </View>
    </View>
  );
}

function TransactionCard({ transaction }: { transaction: WalletTransaction }) {
  const { txid, direction, amount, date, confirmed } = transaction;
  const status = confirmed ? 'Confirmed' : 'Unconfirmed';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[direction, amount, status, date].filter(Boolean).join(', ')}
      accessibilityHint="Opens the transaction"
      onPress={() => open(txid)}
      className="gap-1 rounded-2xl bg-surface p-4 active:bg-sky-100 dark:active:bg-surface-muted">
      <View className="flex-row items-baseline gap-3">
        <Text className="flex-1 text-base font-semibold text-content">
          {[direction, amount].filter(Boolean).join(' ')}
        </Text>
        {date ? <Text className="text-[13px] text-content-muted">{date}</Text> : null}
      </View>
      <Text numberOfLines={1} ellipsizeMode="middle" className="text-sm text-content-muted">
        {txid}
      </Text>
      <View className="flex-row items-center gap-2">
        <Dot className={confirmed ? GREEN : GREY} />
        <Text className="text-[13px] text-content-muted">{status}</Text>
      </View>
    </Pressable>
  );
}

/** A transaction's inputs or outputs: each address opens its own scan. */
function Transfers({ title, transfers }: { title: string; transfers: CryptoTransfer[] }) {
  if (!transfers.length) return null;
  return (
    <>
      <Title>{`${title} (${transfers.length})`}</Title>
      <Card>
        {transfers.map(({ address, amount }, index) => (
          <Pressable
            key={index}
            accessibilityRole="button"
            accessibilityLabel={[address, amount].filter(Boolean).join(', ')}
            accessibilityHint="Scans this wallet"
            onPress={() => open(address)}
            className={`flex-row items-center gap-3 py-3 active:opacity-60 ${index ? 'border-t border-border' : ''}`}>
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} ellipsizeMode="middle" className="text-sm text-content">
                {address}
              </Text>
              {amount ? <Text className="text-[13px] text-content-muted">{amount}</Text> : null}
            </View>
            <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
          </Pressable>
        ))}
      </Card>
    </>
  );
}

function Result({ result }: { result: CryptoResult }) {
  return (
    <Appear className="gap-2.5">
      {result.kind === 'wallet' && result.watchlist.state === 'listed' ? (
        <ListedNotice label={result.watchlist.label} details={result.watchlist.details} />
      ) : null}
      <Heading result={result} />
      {result.facts.length ? (
        <Card>
          <FactRows facts={result.facts} />
        </Card>
      ) : null}
      {result.kind === 'hash' ? (
        <>
          <Transfers title="From" transfers={result.inputs} />
          <Transfers title="To" transfers={result.outputs} />
        </>
      ) : result.transactions.length ? (
        <>
          <Title>{`Recent transactions (${result.transactions.length})`}</Title>
          {result.transactions.map((transaction) => (
            <TransactionCard key={transaction.txid} transaction={transaction} />
          ))}
        </>
      ) : null}
    </Appear>
  );
}

/** A scan in whatever state it is in, once there is something to scan. */
export function CryptoView({ state, onRetry }: { state: ScanState<CryptoResult>; onRetry: () => void }) {
  switch (state.status) {
    case 'idle':
      return null;
    case 'invalid':
      return (
        <NoResults
          title="Not a wallet or transaction"
          description="Check for missing characters. Bitcoin and Ethereum addresses and transaction hashes can be scanned."
        />
      );
    case 'loading':
    case 'confirm':
      return (
        <View accessibilityLabel="Scanning" className="gap-2.5">
          <EntityCardPlaceholder />
          <EntityCardPlaceholder />
          <EntityCardPlaceholder />
        </View>
      );
    case 'error':
      return <SearchError error={state.error} onRetry={onRetry} />;
    case 'done':
      return <Result result={state.result} />;
  }
}
