import { useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { CryptoExport } from '@/components/crypto/crypto-export';
import { CryptoView } from '@/components/crypto/crypto-view';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { PreviousScanDialog } from '@/components/search/previous-scan-dialog';
import { SearchBar } from '@/components/search/search-bar';
import { EmptyState } from '@/components/ui/empty-state';
import { CRYPTO_SCANNER } from '@/constants/modules';
import { useScan } from '@/hooks/use-scan';
import { scanCrypto } from '@/services/crypto-scan';
import { isCryptoTarget } from '@/utils/crypto';

/** Entity Lookup > Crypto Scanner, in the Wanted List's style. A scan has one result, so it is shown right here. */
export default function CryptoScannerScreen() {
  return (
    <ModuleGate module={CRYPTO_SCANNER}>
      <CryptoSearch />
    </ModuleGate>
  );
}

function CryptoSearch() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const { state, scan, retry, clear, runAgain, showPrevious } = useScan({ run: scanCrypto, accepts: isCryptoTarget });
  const idle = state.status === 'idle';

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={CRYPTO_SCANNER.title}
          actions={state.status === 'done' ? <CryptoExport result={state.result} /> : null}
        />
        <View className="px-3 pb-3">
          <SearchBar
            plain
            value={text}
            onChangeText={setText}
            onSubmit={(target) => {
              Keyboard.dismiss();
              setText(target);
              scan(target);
            }}
            onClear={() => {
              setText('');
              clear();
            }}
            alwaysClearable={!idle}
            placeholder="Wallet address or transaction hash"
          />
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          // Fills the screen, so the empty state can sit in the middle of it.
          flexGrow: 1,
          justifyContent: idle ? 'center' : undefined,
          padding: 12,
          paddingBottom: insets.bottom + 24,
        }}>
        {idle ? (
          <EmptyState
            icon={CRYPTO_SCANNER.icon}
            title="Scan a wallet or transaction"
            description="Enter a wallet address or a transaction hash to see its activity."
          />
        ) : (
          <CryptoView state={state} onRetry={retry} />
        )}
      </ScrollView>
      <PreviousScanDialog state={state} onRunAgain={runAgain} onShowPrevious={showPrevious} />
    </View>
  );
}
