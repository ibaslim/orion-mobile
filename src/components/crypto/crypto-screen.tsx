import { useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { CryptoResultView } from '@/components/crypto/crypto-result';
import { EntityCardPlaceholder } from '@/components/entity/entity-card';
import { EarlierScanLine, ScanAgainDialog } from '@/components/lookup/scan-parts';
import { HeaderButton, ModuleHeader } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { EmptyState } from '@/components/ui/empty-state';
import { NoResults } from '@/components/ui/no-results';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { CRYPTO_SCANNER } from '@/constants/lookups';
import { useScan } from '@/hooks/use-scan';
import { scanCrypto, type CryptoScan } from '@/services/crypto-scan';
import { CRYPTO_LISTS, cryptoKind, cryptoProblem, toCryptoExport, toCryptoTarget } from '@/utils/crypto';

/** The rows a result has, for its placeholder. */
const ROWS = {
  wallet: ['Balance', 'Total received', 'Total sent', 'Transactions', 'Last used'],
  hash: ['Date', 'Amount', 'Fee', 'Total paid', 'Confirmations'],
} as const;

const useCryptoScan = (initial?: string) => useScan<CryptoScan>(scanCrypto, initial);

type FrameProps = {
  title: string;
  scan: ReturnType<typeof useCryptoScan>;
  /** Under the title. */
  search?: ReactNode;
  /** Before anything is scanned. */
  intro?: ReactNode;
};

/** The header, and the scan in whatever state it is in. */
function Frame({ title, scan, search: searchField, intro }: FrameProps) {
  const insets = useSafeAreaInsets();
  const [exporting, setExporting] = useState(false);
  const { state, search } = scan;
  const result = state.status === 'done' && state.result.kind !== 'missing' ? state.result : null;
  const idle = state.status === 'idle';

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={title}
          actions={
            result ? <HeaderButton icon={ICONS.download} label="Export" onPress={() => setExporting(true)} /> : null
          }
        />
        {searchField}
      </View>
      <ScrollView
        // Another scan starts at its top.
        key={idle ? '' : state.query}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          // Fills the screen, so the empty state can sit in the middle of it.
          flexGrow: 1,
          justifyContent: idle ? 'center' : undefined,
          padding: 12,
          paddingBottom: insets.bottom + 24,
        }}>
        {state.status === 'idle' ? (
          intro
        ) : state.status === 'loading' ? (
          <View accessibilityLabel="Scanning" className="gap-2.5">
            <EntityCardPlaceholder />
            <EntityCardPlaceholder rows={ROWS[cryptoKind(state.query)]} />
          </View>
        ) : state.status === 'error' ? (
          <SearchError error={state.error} onRetry={() => search(state.query, state.fresh)} />
        ) : (
          <>
            {state.scannedAt ? (
              <EarlierScanLine scannedAt={state.scannedAt} onScanAgain={() => search(state.query, true)} />
            ) : null}
            <CryptoResultView result={state.result} />
          </>
        )}
      </ScrollView>
      <ScanAgainDialog
        what={!idle && cryptoKind(state.query) === 'hash' ? 'this transaction' : 'this wallet'}
        takes="a few seconds"
        earlier={state.status === 'loading' ? state.earlier : undefined}
      />
      {result ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: 'crypto', id: result.id, raw: toCryptoExport(result), whole: CRYPTO_LISTS }}
          title={result.id}
        />
      ) : null}
    </View>
  );
}

/** Entity Lookup > Crypto Scanner. */
export function CryptoScreen() {
  return (
    <ModuleGate module={CRYPTO_SCANNER}>
      <CryptoSearch />
    </ModuleGate>
  );
}

function CryptoSearch() {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();
  const scan = useCryptoScan();

  const run = (typed: string) => {
    const target = toCryptoTarget(typed);
    const reason = cryptoProblem(target);
    setProblem(reason);
    if (reason) return;
    Keyboard.dismiss();
    setText(target);
    scan.search(target);
  };

  return (
    <Frame
      title={CRYPTO_SCANNER.title}
      scan={scan}
      search={
        <View className="gap-1.5 px-3 pb-3">
          <SearchBar
            plain
            value={text}
            onChangeText={(value) => {
              setText(value);
              setProblem(undefined);
            }}
            onSubmit={run}
            onClear={() => {
              setText('');
              setProblem(undefined);
              scan.clear();
            }}
            alwaysClearable={scan.state.status !== 'idle'}
            placeholder="Bitcoin address or transaction"
          />
          {problem ? (
            <Text accessibilityLiveRegion="polite" className="px-1 text-[13px] text-danger">
              {problem}
            </Text>
          ) : null}
        </View>
      }
      intro={
        <EmptyState
          icon={CRYPTO_SCANNER.icon}
          title="Scan a wallet or transaction"
          description="Enter a Bitcoin address or transaction hash to see its activity, and whether the wallet is sanctioned."
        />
      }
    />
  );
}

/** A wallet or transaction tapped in a result, scanned as it opens. Back returns to where it was tapped. */
export function CryptoTargetScreen({ target: given }: { target: string }) {
  const target = toCryptoTarget(given);
  return (
    <ModuleGate module={CRYPTO_SCANNER}>
      {cryptoProblem(target) ? <BadTarget /> : <CryptoTarget target={target} />}
    </ModuleGate>
  );
}

function CryptoTarget({ target }: { target: string }) {
  return <Frame title={cryptoKind(target) === 'hash' ? 'Transaction' : 'Wallet'} scan={useCryptoScan(target)} />;
}

/** From a broken link. */
function BadTarget() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader title={CRYPTO_SCANNER.title} />
      </View>
      <View className="p-3">
        <NoResults title="Can’t be scanned" description="Only Bitcoin addresses and transaction hashes can be." />
      </View>
    </View>
  );
}
