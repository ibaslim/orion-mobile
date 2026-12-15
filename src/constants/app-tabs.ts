import type { SymbolIcon } from '@/types/ui';

/** A tab of the signed-in app. `name` is the route file inside src/app/(app). */
export type AppTab = {
  name: string;
  title: string;
  icon: SymbolIcon;
};

/**
 * Tabs in bar order. Placeholders until the screens are built. Roles (admin, member, analyst, demo)
 * decide which tabs a user sees; that is Phase 3 and not wired yet.
 */
export const APP_TABS: readonly AppTab[] = [
  { name: 'home', title: 'Home', icon: { sf: 'house', md: 'home' } },
  { name: 'intelligence', title: 'Intelligence', icon: { sf: 'magnifyingglass', md: 'travel_explore' } },
  { name: 'vault', title: 'Vault', icon: { sf: 'lock.shield', md: 'shield_lock' } },
  { name: 'notifications', title: 'Notifications', icon: { sf: 'bell', md: 'notifications' } },
  { name: 'account', title: 'Account', icon: { sf: 'person.crop.circle', md: 'account_circle' } },
];
