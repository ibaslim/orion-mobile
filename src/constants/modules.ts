import type { Href } from 'expo-router';

import type { SearchSectionKey } from '@/types/search';
import type { SymbolIcon } from '@/types/ui';
import type { ModuleRequirement } from '@/utils/licenses';

export type IntelligenceModule = {
  title: string;
  icon: SymbolIcon;
  requires: ModuleRequirement;
  /** The module's screen, once it is built. */
  href?: Href;
};

/**
 * The in-scope modules (spec §6.1), in the spec's order, with what unlocks each (spec §5.2).
 * Out-of-scope modules (§6.2) are never listed.
 */
export const MODULES: readonly IntelligenceModule[] = [
  {
    title: 'General Intelligence',
    icon: { sf: 'doc.text.magnifyingglass', md: 'article' },
    requires: { module: 'general' },
    href: '/module/general',
  },
  {
    title: 'Data Breach',
    icon: { sf: 'externaldrive.badge.exclamationmark', md: 'database' },
    requires: { module: 'breach' },
    href: '/module/breach',
  },
  {
    title: 'Marketplace',
    icon: { sf: 'cart', md: 'storefront' },
    requires: { module: 'marketplace' },
    href: '/module/marketplace',
  },
  {
    title: 'Compromise Monitoring',
    icon: { sf: 'exclamationmark.shield', md: 'gpp_maybe' },
    requires: { module: 'defacement' },
    href: '/module/compromise',
  },
  { title: 'Social', icon: { sf: 'bubble.left.and.bubble.right', md: 'forum' }, requires: { module: 'social' } },
  { title: 'Exploit', icon: { sf: 'ladybug', md: 'bug_report' }, requires: { module: 'exploit' } },
  {
    title: 'Actors and Malware',
    icon: { sf: 'person.crop.circle.badge.exclamationmark', md: 'coronavirus' },
    requires: { flag: 'apt_intel' },
  },
  { title: 'News and Feed', icon: { sf: 'newspaper', md: 'newspaper' }, requires: { module: 'feed' } },
  {
    title: 'Entity Lookup',
    icon: { sf: 'person.text.rectangle', md: 'person_search' },
    requires: { flag: 'scanning' },
  },
  { title: 'Stealerlogs', icon: { sf: 'key.horizontal', md: 'key' }, requires: { module: 'stealer_logs' } },
  // The spec doesn't say which licence unlocks Network Intel yet; only Enterprise is assumed.
  { title: 'Network Intel', icon: { sf: 'network', md: 'lan' }, requires: 'enterprise' },
];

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
