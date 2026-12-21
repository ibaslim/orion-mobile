import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccessNotice } from '@/components/access/access-notice';
import { ModuleHeader } from '@/components/navigation/menu-header';
import type { IntelligenceModule } from '@/constants/modules';
import { useAccessUser } from '@/hooks/use-access';
import { moduleAccess } from '@/utils/access';

/**
 * Around every module's screen: the menu doesn't open a locked module, but a link can. A locked one
 * keeps its header and menu and says why; its screen is never drawn, so it asks the server nothing.
 */
export function ModuleGate({ module, children }: { module: IntelligenceModule; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const access = moduleAccess(useAccessUser(), module.requires);
  if (access.allowed) return children;
  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-page">
      <ModuleHeader title={module.title} />
      <View className="px-5 pt-2">
        <AccessNotice name={module.title} denial={access} />
      </View>
    </View>
  );
}
