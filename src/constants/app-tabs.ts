import Bell from 'lucide-react-native/icons/bell';
import CircleUser from 'lucide-react-native/icons/circle-user';
import House from 'lucide-react-native/icons/house';
import Network from 'lucide-react-native/icons/network';
import Vault from 'lucide-react-native/icons/vault';

import type { AppIcon } from '@/types/ui';

/** A tab of the signed-in app. `name` is the route file inside src/app/(app). */
export type AppTab = {
  name: string;
  title: string;
  icon: AppIcon;
};

/**
 * Tabs in bar order. Placeholders until the screens are built. Roles (admin, member, analyst, demo)
 * decide which tabs a user sees; that is Phase 3 and not wired yet.
 */
export const APP_TABS: readonly AppTab[] = [
  { name: 'home', title: 'Home', icon: House },
  { name: 'intelligence', title: 'Intelligence', icon: Network },
  { name: 'vault', title: 'Vault', icon: Vault },
  { name: 'notifications', title: 'Notifications', icon: Bell },
  { name: 'account', title: 'Account', icon: CircleUser },
];
