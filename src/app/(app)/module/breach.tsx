import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { BREACH_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/breach');

export default function DataBreachScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={BREACH_MODULE} />
    </ModuleGate>
  );
}
