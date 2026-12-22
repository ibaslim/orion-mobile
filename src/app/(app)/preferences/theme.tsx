import { View } from 'react-native';

import { SubScreen } from '@/components/navigation/sub-screen';
import { Text } from '@/components/ui/text';
import { ThemeSwitcher } from '@/components/ui/theme-switcher';

/** Picks light, dark or the phone's setting. The choice applies across the app at once. */
export default function ThemeScreen() {
  return (
    <SubScreen title="Theme">
      <View className="gap-4">
        <Text className="text-base text-content">Choose light, dark, or follow the phone.</Text>
        <ThemeSwitcher />
      </View>
    </SubScreen>
  );
}
