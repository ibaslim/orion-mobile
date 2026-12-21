import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { ACTORS_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/actors');

export default function ActorsAndMalwareScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={ACTORS_MODULE} />
    </ModuleGate>
  );
}
