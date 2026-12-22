import { View } from 'react-native';

import { SubScreen } from '@/components/navigation/sub-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

/** Generates a recovery key. Not wired yet, so the action is disabled. */
export default function RecoveryKeyScreen() {
  return (
    <SubScreen title="Recovery key">
      <View className="gap-3">
        <Text className="text-base text-content">
          Generate a key for account recovery. A new key replaces the previous one.
        </Text>
        <Text className="text-sm text-content-muted">Keep it somewhere safe. It is the way back in if you lose access.</Text>
      </View>
      <Button label="Generate / replace recovery key" variant="secondary" />
    </SubScreen>
  );
}
