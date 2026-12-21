import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { GENERAL_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/general');

export default function GeneralIntelligenceScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={GENERAL_MODULE} />
    </ModuleGate>
  );
}
