import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { getErrorMessage } from '@/services/api';
import { createExport, saveExport, shareExport, type ExportFile } from '@/services/report-export';
import { toast } from '@/services/toast';
import type { ExportFormat, ReportSource } from '@/utils/report-export';

const OPTIONS: { format: ExportFormat; title: string; hint: string }[] = [
  { format: 'pdf', title: 'PDF', hint: 'A document to read, print or send' },
  { format: 'json', title: 'JSON', hint: 'A STIX bundle for other security tools, or the full record if there is none' },
  { format: 'csv', title: 'CSV', hint: 'Every field in one spreadsheet row' },
];
const LIST_HINTS: Partial<Record<ExportFormat, string>> = {
  json: 'Everything the server sent, for other tools',
  csv: 'A spreadsheet with a row for each result',
};

export type ExportSheetProps = { visible: boolean; onClose: () => void; source: ReportSource; title: string };

/**
 * The web's Export Report dialog as a sheet. The file is made while the sheet is open (closing it
 * cancels). iOS then goes straight to the share sheet, which can save too; Android asks whether to
 * save or share. Both open once this sheet is gone: iOS can't show one above the other.
 */
export function ExportSheet({ visible, onClose, source, title }: ExportSheetProps) {
  const spinner = useCSSVariable('--color-content');
  const options = source.list
    ? OPTIONS.map((option) => ({ ...option, hint: LIST_HINTS[option.format] ?? option.hint }))
    : OPTIONS;
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [made, setMade] = useState<ExportFile | null>(null);
  const work = useRef<AbortController | null>(null);
  /** What to open once the sheet has closed. */
  const next = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      work.current?.abort();
    },
    [],
  );

  const close = () => {
    work.current?.abort();
    work.current = null;
    setBusy(null);
    onClose();
  };
  const closeThen = (action: () => void) => {
    next.current = action;
    close();
  };
  const onDismissed = () => {
    setMade(null);
    const action = next.current;
    next.current = null;
    action?.();
  };

  const choose = (format: ExportFormat) => {
    if (work.current) return;
    const controller = new AbortController();
    work.current = controller;
    setBusy(format);
    createExport(format, source, title, controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return;
        if (!file) {
          close();
        } else if (Platform.OS === 'android') {
          work.current = null;
          setBusy(null);
          setMade(file);
        } else {
          closeThen(() => void shareExport(file));
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        work.current = null;
        setBusy(null);
        toast.failure(getErrorMessage(error));
      });
  };

  return (
    <Sheet visible={visible} onClose={close} onDismissed={onDismissed} title={made ? 'Report ready' : 'Export report'}>
      {made ? (
        <View className="gap-3 px-6 pb-2 pt-1">
          <Text selectable className="pb-1 text-sm leading-5 text-content-muted">
            {made.name}
          </Text>
          <Button label="Save to phone" icon={ICONS.download} onPress={() => closeThen(() => void saveExport(made))} />
          <Button
            label="Share"
            icon={ICONS.share}
            variant="secondary"
            onPress={() => closeThen(() => void shareExport(made))}
          />
        </View>
      ) : (
        <View className="px-6 pb-2">
          {options.map(({ format, title: label, hint }, index) => (
            <Pressable
              key={format}
              accessibilityRole="button"
              accessibilityLabel={`Export as ${label}`}
              accessibilityHint={hint}
              accessibilityState={{ disabled: busy !== null, busy: busy === format }}
              disabled={busy !== null}
              onPress={() => choose(format)}
              className={`min-h-16 flex-row items-center gap-4 py-3 active:opacity-60 ${index ? 'border-t border-border' : ''} ${busy && busy !== format ? 'opacity-50' : ''}`}>
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-medium text-content">{label}</Text>
                <Text className="text-[13px] leading-5 text-content-muted">{hint}</Text>
              </View>
              {busy === format ? (
                <ActivityIndicator size="small" color={typeof spinner === 'string' ? spinner : undefined} />
              ) : (
                <Icon icon={ICONS.chevronRight} size={18} tone="muted" />
              )}
            </Pressable>
          ))}
        </View>
      )}
    </Sheet>
  );
}
