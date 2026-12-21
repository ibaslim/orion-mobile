import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { COMPROMISE_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/compromise');

export default function CompromiseMonitoringScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={COMPROMISE_MODULE} />
    </ModuleGate>
  );
}
