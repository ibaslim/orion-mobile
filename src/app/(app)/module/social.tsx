import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { SOCIAL_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/social');

export default function SocialScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={SOCIAL_MODULE} />
    </ModuleGate>
  );
}
