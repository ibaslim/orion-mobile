import { ModuleGate } from '@/components/access/module-gate';
import { ModuleScreen } from '@/components/module/module-screen';
import { moduleByHref } from '@/constants/modules';
import { FEED_MODULE } from '@/constants/report-modules';

const MODULE = moduleByHref('/module/feed');

export default function NewsAndFeedScreen() {
  return (
    <ModuleGate module={MODULE}>
      <ModuleScreen module={FEED_MODULE} />
    </ModuleGate>
  );
}
