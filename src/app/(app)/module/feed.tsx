import { ModuleScreen } from '@/components/module/module-screen';
import { FEED_MODULE } from '@/constants/report-modules';

export default function NewsAndFeedScreen() {
  return <ModuleScreen module={FEED_MODULE} />;
}
