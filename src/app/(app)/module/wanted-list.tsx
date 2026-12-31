import { LookupScreen } from '@/components/lookup/lookup-screen';
import { LOOKUPS } from '@/constants/lookups';

/** Entity Lookup > Wanted List: people, companies and others on sanctions and wanted lists. */
export default function WantedListScreen() {
  return <LookupScreen lookup={LOOKUPS.wanted} />;
}
