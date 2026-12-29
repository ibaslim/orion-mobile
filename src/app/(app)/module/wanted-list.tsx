 import { View } from 'react-native';
  import { useSafeAreaInsets } from 'react-native-safe-area-context';
  import { ModuleGate } from '@/components/access/module-gate';
  import { ModuleHeader } from '@/components/navigation/menu-header';
  import { Text } from '@/components/ui/text';
  import { WANTED_LIST } from '@/constants/modules';
  import { EmptyState } from '@/components/ui/empty-state';
  export default function WantedListScreen() {
      const insets = useSafeAreaInsets();
      return (
          <ModuleGate module={WANTED_LIST}>
              <View style={{paddingTop: insets.top}} className="flex-1 bg-page">
                  <ModuleHeader title={WANTED_LIST.title}/>
                  <EmptyState icon={WANTED_LIST.icon} title={"Search the Wanted List"}/>
              </View>
          </ModuleGate>
      );
  }