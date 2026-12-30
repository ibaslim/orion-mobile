import BookOpen from 'lucide-react-native/icons/book-open';
import Briefcase from 'lucide-react-native/icons/briefcase';
import Building2 from 'lucide-react-native/icons/building-2';
import CircleQuestionMark from 'lucide-react-native/icons/circle-question-mark';
import FolderOpen from 'lucide-react-native/icons/folder-open';
import Globe from 'lucide-react-native/icons/globe';
import Megaphone from 'lucide-react-native/icons/megaphone';
import ScrollText from 'lucide-react-native/icons/scroll-text';
import Settings from 'lucide-react-native/icons/settings';
import Users from 'lucide-react-native/icons/users';
import Vault from 'lucide-react-native/icons/vault';
import Waypoints from 'lucide-react-native/icons/waypoints';
// import { MODULES, WANTED_LIST, type IntelligenceModule } from '@/constants/modules';
import { GEO_FENCING, MODULES, WANTED_LIST, type IntelligenceModule } from '@/constants/modules';
import type { AppIcon } from '@/types/ui';

/** Something the design lists that isn't built yet: it opens a screen that says so. */
export type PlannedItem = { title: string; icon: AppIcon; planned: string };

export type MenuItem = IntelligenceModule | PlannedItem;

export type MenuSection = {
  title: string;
  items: readonly MenuItem[];
  /** Unfolded when the app starts; the others start folded. */
  startsOpen?: boolean;
};

/** The side menu, from the Figma design: each inner list is one card. Its Custom Feed is left out on purpose. */
export const MENU_CARDS: readonly (readonly MenuSection[])[] = [
  [{ title: 'Intelligence', items: MODULES, startsOpen: true }],
  [
    {
      title: 'Analysis',
      items: [
        { title: 'CTI Graph', icon: Waypoints, planned: 'cti-graph' },
        { title: 'Threat Lens', icon: Globe, planned: 'threat-lens' },
        GEO_FENCING,
        { title: 'Directory', icon: FolderOpen, planned: 'directory' },
      ],
    },
      {
        title: 'Entity Lookup',
        items: [WANTED_LIST],
      },


    {
      title: 'Workspace',
      items: [
        { title: 'Case Management', icon: Briefcase, planned: 'case-management' },
        { title: 'Orion Vault', icon: Vault, planned: 'vault' },
      ],
    },
    {
      title: 'Administration',
      items: [
        { title: 'Users', icon: Users, planned: 'users' },
        { title: 'Tenants', icon: Building2, planned: 'tenants' },
        { title: 'Logs', icon: ScrollText, planned: 'logs' },
        { title: 'System Settings', icon: Settings, planned: 'system-settings' },
      ],
    },
  ],
];

/** The row under the cards. */
export const MENU_FOOTER: readonly PlannedItem[] = [
  { title: 'Help & Support', icon: CircleQuestionMark, planned: 'help' },
  { title: 'Documentation', icon: BookOpen, planned: 'documentation' },
  { title: 'Whistle Blowing', icon: Megaphone, planned: 'whistle-blowing' },
];

/** The item a "not built yet" screen was opened for. */
export function plannedItem(key: string | undefined): PlannedItem | undefined {
  const items = [...MENU_CARDS.flat().flatMap((section) => section.items), ...MENU_FOOTER];
  return items.find((item): item is PlannedItem => 'planned' in item && item.planned === key);
}
