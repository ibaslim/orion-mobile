import { ModuleScreen } from '@/components/module/module-screen';
import { COMPROMISE_MODULE } from '@/constants/report-modules';

export default function CompromiseMonitoringScreen() {
  return <ModuleScreen module={COMPROMISE_MODULE} />;
}
