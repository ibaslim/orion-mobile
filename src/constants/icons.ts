import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import Braces from 'lucide-react-native/icons/braces';
import Building2 from 'lucide-react-native/icons/building-2';
import Calendar from 'lucide-react-native/icons/calendar';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CircleX from 'lucide-react-native/icons/circle-x';
import Copy from 'lucide-react-native/icons/copy';
import Download from 'lucide-react-native/icons/download';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import FileText from 'lucide-react-native/icons/file-text';
import FolderOpen from 'lucide-react-native/icons/folder-open';
import Globe from 'lucide-react-native/icons/globe';
import KeyRound from 'lucide-react-native/icons/key-round';
import Languages from 'lucide-react-native/icons/languages';
import Layers from 'lucide-react-native/icons/layers';
import Link from 'lucide-react-native/icons/link';
import Lock from 'lucide-react-native/icons/lock';
import LogOut from 'lucide-react-native/icons/log-out';
import Mail from 'lucide-react-native/icons/mail';
import MapPin from 'lucide-react-native/icons/map-pin';
import TextAlignJustifyStart from 'lucide-react-native/icons/text-align-justify-start';
import Minus from 'lucide-react-native/icons/minus';
import Plane from 'lucide-react-native/icons/plane';
import Plus from 'lucide-react-native/icons/plus';
import Radar from 'lucide-react-native/icons/radar';
import Search from 'lucide-react-native/icons/search';
import Share2 from 'lucide-react-native/icons/share-2';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Ship from 'lucide-react-native/icons/ship';
import Settings2 from 'lucide-react-native/icons/settings-2';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserRound from 'lucide-react-native/icons/user-round';
import WifiOff from 'lucide-react-native/icons/wifi-off';
import X from 'lucide-react-native/icons/x';

import type { AppIcon } from '@/types/ui';

/**
 * Icons used by the shared UI components, from Lucide (lucide.dev), as in the Figma design. Import
 * each from its own file, never from 'lucide-react-native' itself: that would bundle every icon.
 */
export const ICONS = {
  user: UserRound,
  lock: Lock,
  mail: Mail,
  key: KeyRound,
  domain: Globe,
  shield: ShieldCheck,
  eye: Eye,
  eyeOff: EyeOff,
  search: Search,
  clear: CircleX,
  close: X,
  filter: Settings2,
  menu: TextAlignJustifyStart,
  locked: Lock,
  error: CircleAlert,
  offline: WifiOff,
  back: ArrowLeft,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  calendar: Calendar,
  arrowUp: ArrowUp,
  check: CircleCheck,
  tick: Check,
  copy: Copy,
  link: Link,
  share: Share2,
  download: Download,
  ai: Sparkles,
  openExternal: ExternalLink,
  code: Braces,
  file: FileText,
  folder: FolderOpen,
  company: Building2,
  language: Languages,
  location: MapPin,
  layers: Layers,
  plane: Plane,
  ship: Ship,
  threats: Radar,
  trash: Trash2,
  add: Plus,
  minus: Minus,
  chevronDown: ChevronDown,
  signOut: LogOut,
} as const satisfies Record<string, AppIcon>;
