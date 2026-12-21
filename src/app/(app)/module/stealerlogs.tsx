import { ModuleGate } from '@/components/access/module-gate';
import { StealerScreen } from '@/components/module/stealer-screen';
import { moduleByHref } from '@/constants/modules';

const MODULE = moduleByHref('/module/stealerlogs');

export default function StealerlogsScreen() {
  return (
    <ModuleGate module={MODULE}>
      <StealerScreen />
    </ModuleGate>
  );
}
