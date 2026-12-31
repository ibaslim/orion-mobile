import { LookupScreen } from '@/components/lookup/lookup-screen';
import { LOOKUPS } from '@/constants/lookups';

/** Entity Lookup > Lookalike Scanner: registered domains spelled like yours, and what they are used for. */
export default function LookalikeScannerScreen() {
  return <LookupScreen lookup={LOOKUPS.lookalike} />;
}
