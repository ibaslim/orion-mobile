import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { MARKETPLACE_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/marketplace');

export default function MarketplaceScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={MARKETPLACE_MODULE} />
    </ModuleGate>
  );
}
