import { Stack } from 'expo-router';

/**
 * Signed-in area. The main tabs live in (tabs); screens opened from them (security, preferences) are
 * stacked above the tabs, so the tab bar is hidden there and the back chevron returns to the tab.
 */
export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
