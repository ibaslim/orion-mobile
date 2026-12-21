import type { Href } from 'expo-router';
import Biohazard from 'lucide-react-native/icons/biohazard';
import Bug from 'lucide-react-native/icons/bug';
import Database from 'lucide-react-native/icons/database';
import FileText from 'lucide-react-native/icons/file-text';
import FingerprintPattern from 'lucide-react-native/icons/fingerprint-pattern';
import KeyRound from 'lucide-react-native/icons/key-round';
import Layers from 'lucide-react-native/icons/layers';
import MessagesSquare from 'lucide-react-native/icons/messages-square';
import Newspaper from 'lucide-react-native/icons/newspaper';
import ShieldAlert from 'lucide-react-native/icons/shield-alert';
import Store from 'lucide-react-native/icons/store';

import type { SearchMode } from '@/services/search';
import type { SearchSectionKey } from '@/types/search';
import type { AppIcon } from '@/types/ui';
import type { ModuleRequirement } from '@/utils/licenses';

export type IntelligenceModule = {
  title: string;
  icon: AppIcon;
  requires: ModuleRequirement;
  /** The module's screen, once it is built. */
  href?: Href;
};

/** Home's two searches, as its menu lists them. Deep Search is the one Home opens on. Who gets each: `searchAccess` in utils/access.ts. */
export const SEARCH_MODES: readonly { value: SearchMode; label: string; icon: AppIcon }[] = [
  { value: 'deep', label: 'Deep Search', icon: Layers },
  { value: 'ioc', label: 'IOC', icon: FingerprintPattern },
];

/** Actors & Malware, as a module and as Deep Search's extra apt-intel request. */
export const ACTORS_REQUIRE: ModuleRequirement = { flag: 'apt_intel' };

/**
 * The in-scope modules (spec §6.1), in the spec's order, with what unlocks each (spec §5.2).
 * Out-of-scope modules (§6.2) are never listed.
 * Entity Lookup and Network Intel are in the spec but left out of the list on purpose.
 */
export const MODULES: readonly IntelligenceModule[] = [
  {
    title: 'General Intelligence',
    icon: FileText,
    requires: { module: 'general' },
    href: '/module/general',
  },
  {
    title: 'Data Breach',
    icon: Database,
    requires: { module: 'breach' },
    href: '/module/breach',
  },
  {
    title: 'Marketplace',
    icon: Store,
    requires: { module: 'marketplace' },
    href: '/module/marketplace',
  },
  {
    title: 'Compromise Monitoring',
    icon: ShieldAlert,
    requires: { module: 'defacement' },
    href: '/module/compromise',
  },
  {
    title: 'Social',
    icon: MessagesSquare,
    requires: { module: 'social' },
    href: '/module/social',
  },
  {
    title: 'Exploit',
    icon: Bug,
    requires: { module: 'exploit' },
    href: '/module/exploit',
  },
  {
    title: 'Actors and Malware',
    icon: Biohazard,
    requires: ACTORS_REQUIRE,
    href: '/module/actors',
  },
  {
    title: 'News and Feed',
    icon: Newspaper,
    requires: { module: 'feed' },
    href: '/module/feed',
  },
  {
    title: 'Stealerlogs',
    icon: KeyRound,
    requires: { module: 'stealer_logs' },
    href: '/module/stealerlogs',
  },
];

/** A listed module by its screen, for that screen's route. */
export function moduleByHref(href: Href): IntelligenceModule {
  const module = MODULES.find((item) => item.href === href);
  if (!module) throw new Error(`No module opens ${String(href)}`);
  return module;
}

/**
 * Search sections in the web app's order (its `sortGroupedResults` pipe, then Social, then IOC's two
 * tabs). `title` names a section in chips; `heading` is the web app's name for its panel
 * ("Leak Results").
 */
export const SEARCH_SECTIONS: readonly { key: SearchSectionKey; title: string; heading: string }[] = [
  { key: 'defacement_model', title: 'IP Threats', heading: 'IP Threat Report' },
  { key: 'leak_model', title: 'Leak', heading: 'Leak Results' },
  { key: 'market_model', title: 'Market', heading: 'Market Results' },
  { key: 'chat_model', title: 'Chat', heading: 'Chat Results' },
  // Actors & Malware comes before Exploit, as on the web: it merges apt_model, malware_model and
  // POST /api/search/apt-intel into this one section (malware_model is never shown on its own).
  { key: 'apt_model', title: 'Actors & Malware', heading: 'Actors & Malware Results' },
  { key: 'exploit_model', title: 'Exploit', heading: 'Exploit Results' },
  { key: 'malware_model', title: 'Malware', heading: 'Malware Results' },
  { key: 'generic_model', title: 'Generic', heading: 'Generic Results' },
  { key: 'tracking_model', title: 'Tracking', heading: 'Tracking Results' },
  { key: 'news_model', title: 'News', heading: 'News Results' },
  { key: 'social_model', title: 'Social', heading: 'Social Results' },
  // IOC's two tabs, named as the web app's IOC tab names them.
  { key: 'stealer_model', title: 'Stealers', heading: 'Stealers' },
  { key: 'threat_model', title: 'Threats', heading: 'Threats' },
];
