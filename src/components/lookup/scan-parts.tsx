import { Pressable, View } from 'react-native';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Text } from '@/components/ui/text';
import type { EarlierScan } from '@/hooks/use-scan';
import { timeLabel } from '@/utils/calendar';

/** Results from an earlier scan say when it was, and can be scanned for again. */
export function EarlierScanLine({ scannedAt, onScanAgain }: { scannedAt: string; onScanAgain: () => void }) {
  const time = timeLabel(scannedAt);
  return (
    <View className="flex-row items-center gap-3 px-1 pb-2">
      <Text className="flex-1 text-[13px] text-content-muted">{time ? `Scanned ${time}` : 'From an earlier scan'}</Text>
      <Pressable accessibilityRole="button" hitSlop={12} onPress={onScanAgain} className="active:opacity-60">
        <Text className="text-sm font-semibold text-primary">Scan again</Text>
      </Pressable>
    </View>
  );
}

type ScanAgainDialogProps = {
  /** What was scanned, in the middle of a sentence. */
  what: string;
  /** Completes "A new scan can take …". */
  takes: string;
  earlier?: EarlierScan;
};

/** Asked when the same was scanned before, as on the web. Dismissing it stops the scan. */
export function ScanAgainDialog({ what, takes, earlier }: ScanAgainDialogProps) {
  const time = earlier?.scannedAt && timeLabel(earlier.scannedAt);
  return (
    <ConfirmDialog
      visible={!!earlier}
      title="Scan again?"
      message={`You already scanned ${what}${time ? ` on ${time}` : ''}. A new scan can take ${takes}.`}
      cancelLabel="Show last result"
      onCancel={() => earlier?.choose(false)}
      confirmLabel="Run new scan"
      onConfirm={() => earlier?.choose(true)}
      onClose={() => earlier?.choose()}
    />
  );
}
