import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Badge, Card, SectionTitle, ValueRow, type BadgeTone } from '@/components/lookup/check-parts';
import { canOpen, copy, openLink, shortUrl } from '@/components/report/report-parts';
import { Icon } from '@/components/ui/icon';
import { NoResults } from '@/components/ui/no-results';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import {
  cryptoKind,
  NO_ADDRESS,
  WATCHLIST_LABELS,
  type CryptoResult,
  type CryptoTransfer,
  type WalletTransaction,
  type Watchlist,
} from '@/utils/crypto';
import type { EntityFact } from '@/utils/entity';

/** Addresses drawn at a time: a transaction can have thousands. */
const TRANSFERS_STEP = 20;

/** Scans another wallet or transaction, on a screen above this one. */
const open = (target: string) => router.push({ pathname: '/crypto/[target]', params: { target } });

/** What was scanned, and the whole address or hash: a tap copies it. */
function Heading({ id, badge, tone, hint }: { id: string; badge?: string; tone: BadgeTone; hint?: string }) {
  const wallet = cryptoKind(id) === 'wallet';
  const name = wallet ? 'Bitcoin wallet' : 'Bitcoin transaction';
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[name, id, badge, hint].filter(Boolean).join(', ')}
        accessibilityHint={wallet ? 'Copies the address' : 'Copies the hash'}
        onPress={() => void copy(id, wallet ? 'Address' : 'Hash')}
        className="gap-2.5 p-4 active:bg-surface-muted">
        <View className="min-h-6 flex-row items-center gap-3">
          <Text className="flex-1 text-sm text-content-muted">{name}</Text>
          {badge ? <Badge label={badge} tone={tone} /> : null}
        </View>
        <View className="flex-row items-start gap-3">
          <Text className="flex-1 text-[17px] font-bold leading-6 text-content">{id}</Text>
          <View className="pt-1">
            <Icon icon={ICONS.copy} size={16} tone="muted" />
          </View>
        </View>
        {hint ? <Text className="text-[13px] leading-[18px] text-content-muted">{hint}</Text> : null}
      </Pressable>
    </Card>
  );
}

/** A wallet on a sanctions or crime list: which ones, and where they say so. */
function ListedNotice({ watchlist }: { watchlist: Watchlist }) {
  const { state, details, sources } = watchlist;
  return (
    <View className="rounded-2xl border border-danger bg-surface px-4">
      <View accessibilityRole="alert" className="flex-row gap-3 py-4">
        <Icon icon={ICONS.error} size={20} tone="danger" />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold leading-5 text-danger">
            {state === 'sanctioned' ? 'This wallet is sanctioned' : 'This wallet is on a watchlist'}
          </Text>
          {details.length ? <Text className="text-sm leading-5 text-content">{details.join(', ')}</Text> : null}
        </View>
      </View>
      {sources.map((source) => (
        <Pressable
          key={source}
          accessibilityRole={canOpen(source) ? 'link' : 'button'}
          accessibilityLabel={`Source: ${shortUrl(source)}`}
          onPress={() => void openLink(source)}
          className="min-h-12 flex-row items-center gap-3 border-t border-border py-3 active:opacity-60">
          <Text numberOfLines={1} ellipsizeMode="middle" className="flex-1 text-sm text-primary">
            {shortUrl(source)}
          </Text>
          <Icon icon={canOpen(source) ? ICONS.openExternal : ICONS.copy} size={18} tone="primary" />
        </Pressable>
      ))}
    </View>
  );
}

function Facts({ facts }: { facts: EntityFact[] }) {
  if (!facts.length) return null;
  return (
    <Card>
      <View className="px-4 py-1">
        {facts.map(({ label, value }, index) => (
          <ValueRow key={label} label={label} value={value} first={index === 0} />
        ))}
      </View>
    </Card>
  );
}

function TransactionRow({ transaction, first }: { transaction: WalletTransaction; first: boolean }) {
  const { txid, direction, amount, date, confirmed } = transaction;
  const title = [direction, amount].filter(Boolean).join(' ');
  const when = confirmed ? date : 'Not confirmed yet';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, when].filter(Boolean).join(', ')}
      accessibilityHint="Opens the transaction"
      onPress={() => open(txid)}
      className="px-4 active:bg-surface-muted">
      <View className={`flex-row items-center gap-3 py-3 ${first ? '' : 'border-t border-border'}`}>
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-baseline gap-3">
            <Text className="flex-1 text-sm font-semibold leading-5 text-content">{title}</Text>
            {when ? <Text className="text-[13px] text-content-muted">{when}</Text> : null}
          </View>
          <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] leading-[18px] text-content-muted">
            {txid}
          </Text>
        </View>
        <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
      </View>
    </Pressable>
  );
}

/** A transaction's senders or receivers: each opens its own scan. */
function Transfers({ title, transfers }: { title: string; transfers: CryptoTransfer[] }) {
  const [shown, setShown] = useState(TRANSFERS_STEP);
  const count = transfers.length;
  const wallets = transfers.filter(({ address }) => address).length;
  if (!count) return null;
  return (
    <>
      <SectionTitle title={title} hint={wallets === 1 ? '1 wallet' : `${wallets} wallets`} />
      <Card>
        {transfers.slice(0, shown).map(({ address, amount }, index) => (
          <Pressable
            key={address ?? NO_ADDRESS}
            accessibilityRole={address ? 'button' : 'text'}
            accessibilityLabel={[address ?? NO_ADDRESS, amount].filter(Boolean).join(', ')}
            accessibilityHint={address ? 'Scans this wallet' : undefined}
            disabled={!address}
            onPress={() => address && open(address)}
            className="px-4 active:bg-surface-muted">
            <View className={`flex-row items-center gap-3 py-3 ${index ? 'border-t border-border' : ''}`}>
              <View className="flex-1 gap-0.5">
                {amount ? <Text className="text-sm font-semibold leading-5 text-content">{amount}</Text> : null}
                <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] leading-[18px] text-content-muted">
                  {address ?? NO_ADDRESS}
                </Text>
              </View>
              {address ? <Icon icon={ICONS.chevronRight} size={18} tone="muted" /> : null}
            </View>
          </Pressable>
        ))}
        {count > shown ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setShown((current) => current + TRANSFERS_STEP)}
            className="mx-4 min-h-12 justify-center border-t border-border active:opacity-60">
            <Text className="text-sm font-semibold text-primary">{`Show ${Math.min(TRANSFERS_STEP, count - shown)} more`}</Text>
          </Pressable>
        ) : null}
      </Card>
    </>
  );
}

const WATCHLIST_TONES: Record<Watchlist['state'], BadgeTone> = {
  sanctioned: 'bad',
  listed: 'bad',
  clear: 'good',
  unknown: 'none',
};

/** A wallet's or transaction's activity. The wallets and transactions in it can be scanned in turn. */
export function CryptoResultView({ result }: { result: CryptoResult }) {
  if (result.kind === 'missing') {
    return cryptoKind(result.id) === 'hash' ? (
      <NoResults title="Transaction not found" description="Check the hash for a wrong character." />
    ) : (
      <NoResults
        title="No activity found"
        description="This wallet has never been used, or the address has a wrong character."
      />
    );
  }
  if (result.kind === 'hash') {
    const { id, facts, confirmed, from, to } = result;
    return (
      <View className="gap-2.5">
        <Heading
          id={id}
          badge={confirmed === undefined ? undefined : confirmed ? 'Confirmed' : 'Not confirmed yet'}
          tone={confirmed ? 'good' : 'warning'}
        />
        <Facts facts={facts} />
        <Transfers title="From" transfers={from} />
        <Transfers title="To" transfers={to} />
      </View>
    );
  }
  const { id, facts, watchlist, transactions, total } = result;
  const { state, checked } = watchlist;
  const listed = state === 'sanctioned' || state === 'listed';
  return (
    <View className="gap-2.5">
      <Heading
        id={id}
        badge={WATCHLIST_LABELS[state]}
        tone={WATCHLIST_TONES[state]}
        hint={checked && state !== 'unknown' ? `Checked against ${checked} sanctions and crime lists.` : undefined}
      />
      {listed ? <ListedNotice watchlist={watchlist} /> : null}
      <Facts facts={facts} />
      {transactions.length ? (
        <>
          <SectionTitle
            title="Latest transactions"
            hint={`${total ? `${transactions.length} of ${total}. ` : ''}Tap one to see who sent and received it.`}
          />
          <Card>
            {transactions.map((transaction, index) => (
              <TransactionRow key={transaction.txid} transaction={transaction} first={index === 0} />
            ))}
          </Card>
        </>
      ) : null}
    </View>
  );
}
