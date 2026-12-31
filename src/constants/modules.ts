import type { Href } from 'expo-router';
import Biohazard from 'lucide-react-native/icons/biohazard';
import Bug from 'lucide-react-native/icons/bug';
import Database from 'lucide-react-native/icons/database';
import FileText from 'lucide-react-native/icons/file-text';
import KeyRound from 'lucide-react-native/icons/key-round';
import MapPinned from 'lucide-react-native/icons/map-pinned';
import MessagesSquare from 'lucide-react-native/icons/messages-square';
import Newspaper from 'lucide-react-native/icons/newspaper';
import ShieldAlert from 'lucide-react-native/icons/shield-alert';
import Store from 'lucide-react-native/icons/store';
import UserSearch from 'lucide-react-native/icons/user-search';
import Waypoints from 'lucide-react-native/icons/waypoints';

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
    title: 'Actors & Malware',
    icon: Biohazard,
    requires: ACTORS_REQUIRE,
    href: '/module/actors',
  },
  {
    title: 'News Feed',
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

  /** Entity Lookup > Wanted List. */
  export const WANTED_LIST: IntelligenceModule = {
    title: 'Wanted List',
    icon: UserSearch,
    requires: 'enterprise',
    href: '/module/wanted-list',
  };

/** Analysis > Geo Fencing: the web's Satellite Map, without Threat Lens and Imagery Analysis. */
export const GEO_FENCING: IntelligenceModule = {
  title: 'Geo Fencing',
  icon: MapPinned,
  requires: { flag: 'geo_fencing' },
  href: '/module/geo-fencing',
};

/** Analysis > CTI Graph. Reports have a button for it too. */
export const CTI_GRAPH: IntelligenceModule = {
  title: 'CTI Graph',
  icon: Waypoints,
  requires: { flag: 'cti_graph' },
  href: '/module/cti-graph',
};

/** A listed module by its screen, for that screen's route. */
export function moduleByHref(href: Href): IntelligenceModule {
  const module = MODULES.find((item) => item.href === href);
  if (!module) throw new Error(`No module opens ${String(href)}`);
  return module;
}

/**
 * Search sections in the web app's order (its `sortGroupedResults` pipe, then Social, then IOC's
 * results). `title` names a section in chips; `heading` is the web app's name for its panel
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
  // IOC's results, named as the web app's IOC tab names them.
  { key: 'stealer_model', title: 'Stealers', heading: 'Stealers' },
];

/** Deep Search's field, on its tab and on Home. */
export const DEEP_SEARCH_PLACEHOLDER = 'Domain, email or keyword';

/** Deep Search's tabs, in the Search tab's order: the Figma design's, then the sections it leaves out. */
export const DEEP_SEARCH_TABS: readonly { value: SearchSectionKey; label: string }[] = [
  { value: 'generic_model', label: 'General' },
  { value: 'leak_model', label: 'Leak' },
  { value: 'defacement_model', label: 'Defacement' },
  { value: 'exploit_model', label: 'Exploit' },
  { value: 'social_model', label: 'Social' },
  { value: 'market_model', label: 'Marketplace' },
  { value: 'chat_model', label: 'Chat' },
  { value: 'news_model', label: 'News' },
  { value: 'tracking_model', label: 'Tracking' },
  // Holds malware_model's records too. Last, because its results can arrive after the others: a search opens
  // on the first tab with results, and that must not change while someone reads it.
  { value: 'apt_model', label: 'Actors & Malware' },
];
