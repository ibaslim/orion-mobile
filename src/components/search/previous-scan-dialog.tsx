import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { ScanState } from '@/hooks/use-scan';

type PreviousScanDialogProps = {
  state: ScanState<unknown>;
  onRunAgain: () => void;
  onShowPrevious: () => void;
};

/** Asks what to do about something scanned before. Goes on every screen that uses `useScan`. */
export function PreviousScanDialog({ state, onRunAgain, onShowPrevious }: PreviousScanDialogProps) {
  return (
    <ConfirmDialog
      visible={state.status === 'confirm'}
      title="Confirmation!"
      message={state.status === 'confirm' ? state.message : undefined}
      cancelLabel="Use previous"
      confirmLabel="Run again"
      onConfirm={onRunAgain}
      // Anything but "Run again" shows the stored result, closing the dialog included.
      onClose={onShowPrevious}
    />
  );
}
