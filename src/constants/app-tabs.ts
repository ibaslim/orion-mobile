import FileChartColumn from 'lucide-react-native/icons/file-chart-column';
import FingerprintPattern from 'lucide-react-native/icons/fingerprint-pattern';
import House from 'lucide-react-native/icons/house';
import Search from 'lucide-react-native/icons/search';
import UserRound from 'lucide-react-native/icons/user-round';

import type { AppIcon } from '@/types/ui';

/** A tab of the signed-in app. `name` is the route file inside src/app/(app)/(tabs). */
export type AppTab = {
  name: string;
  title: string;
  icon: AppIcon;
};

/**
 * Tabs in bar order. IOC and Custom Report are placeholders until their screens are built.
 * IOC has the same icon as in the side menu (components/navigation/home-drawer.tsx).
 */
export const APP_TABS: readonly AppTab[] = [
  { name: 'home', title: 'Home', icon: House },
  { name: 'search', title: 'Search', icon: Search },
  { name: 'ioc', title: 'IOC', icon: FingerprintPattern },
  { name: 'custom-report', title: 'Custom Report', icon: FileChartColumn },
  { name: 'profile', title: 'Profile', icon: UserRound },
];
