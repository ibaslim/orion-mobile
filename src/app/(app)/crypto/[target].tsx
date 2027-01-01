import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { CryptoExport } from '@/components/crypto/crypto-export';
import { CryptoView } from '@/components/crypto/crypto-view';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { PreviousScanDialog } from '@/components/search/previous-scan-dialog';
import { CRYPTO_SCANNER } from '@/constants/modules';
import { useScan } from '@/hooks/use-scan';
import { scanCrypto } from '@/services/crypto-scan';
import { cryptoKind, isCryptoTarget } from '@/utils/crypto';

/** A wallet or transaction opened from another one's scan. */
export default function CryptoTargetRoute() {
  return (
    <ModuleGate module={CRYPTO_SCANNER}>
      <CryptoTarget />
    </ModuleGate>
  );
}

function CryptoTarget() {
  const { target } = useLocalSearchParams<{ target: string }>();
  const { state, retry, runAgain, showPrevious } = useScan({
    run: scanCrypto,
    accepts: isCryptoTarget,
    initial: target,
  });
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={cryptoKind(target) === 'hash' ? 'Transaction' : 'Wallet'}
          actions={state.status === 'done' ? <CryptoExport result={state.result} /> : null}
        />
      </View>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 24 }}>
        <CryptoView state={state} onRetry={retry} />
      </ScrollView>
      <PreviousScanDialog state={state} onRunAgain={runAgain} onShowPrevious={showPrevious} />
    </View>
  );
}
