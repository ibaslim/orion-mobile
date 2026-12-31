/** Geo Fencing's threat intel: the kinds of record, in the web app's order and colours (`THREAT_LENS_CATEGORY_CONFIG`). */
import Bug from 'lucide-react-native/icons/bug';
import Database from 'lucide-react-native/icons/database';
import Globe from 'lucide-react-native/icons/globe';
import HatGlasses from 'lucide-react-native/icons/hat-glasses';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Newspaper from 'lucide-react-native/icons/newspaper';
import ShieldAlert from 'lucide-react-native/icons/shield-alert';
import Store from 'lucide-react-native/icons/store';
import Users from 'lucide-react-native/icons/users';

import type { SearchSectionKey } from '@/types/search';
import type { AppIcon } from '@/types/ui';

/** Their markers' pictures are made from these icons by scripts/generate-map-icons.js: change both together. */
export const THREAT_CATEGORIES = [
  { key: 'leak_model', label: 'Leak', color: '#f472b6', icon: Database },
  { key: 'tracking_model', label: 'Tracking', color: '#facc15', icon: HatGlasses },
  { key: 'news_model', label: 'News', color: '#22d3ee', icon: Newspaper },
  { key: 'exploit_model', label: 'Exploit', color: '#fb923c', icon: Bug },
  { key: 'defacement_model', label: 'Compromise Monitoring', color: '#f87171', icon: ShieldAlert },
  { key: 'chat_model', label: 'Chat', color: '#a78bfa', icon: MessageCircle },
  { key: 'social_model', label: 'Social', color: '#4ade80', icon: Users },
  { key: 'generic_model', label: 'Generic', color: '#94a3b8', icon: Globe },
  { key: 'market_model', label: 'Marketplace', color: '#ef4444', icon: Store },
] as const satisfies readonly { key: SearchSectionKey; label: string; color: string; icon: AppIcon }[];

export type ThreatCategory = (typeof THREAT_CATEGORIES)[number]['key'];

/** A marker standing for several kinds. */
export const MIXED_COLOR = '#e2e8f0';
/** The icon on every marker, dark on its colour. */
export const THREAT_INK = '#020617';

/** How far back to look, in days. */
export const THREAT_PERIODS = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '240', label: '240 days' },
  { value: '365', label: '1 year' },
] as const;

export type ThreatPeriod = (typeof THREAT_PERIODS)[number]['value'];
export const THREAT_PERIOD: ThreatPeriod = '240';

/** Records of each kind on a page, and the most pages loaded, as on the web. */
export const THREAT_PAGE_SIZE = 100;
export const THREAT_PAGES = 5;
