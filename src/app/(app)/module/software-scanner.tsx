import { LookupScreen } from '@/components/lookup/lookup-screen';
import { LOOKUPS } from '@/constants/lookups';

/** Entity Lookup > Software Scanner: where unofficial copies of a program or game are offered. */
export default function SoftwareScannerScreen() {
  return <LookupScreen lookup={LOOKUPS.software} />;
}
