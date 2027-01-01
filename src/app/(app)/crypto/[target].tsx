import { useLocalSearchParams } from 'expo-router';

import { CryptoTargetScreen } from '@/components/crypto/crypto-screen';

/** Entity Lookup > Crypto Scanner > a wallet or transaction tapped in another one's result. */
export default function CryptoTargetRoute() {
  const { target } = useLocalSearchParams<{ target: string }>();
  return <CryptoTargetScreen target={target} />;
}
