import { useState } from 'react';

import { HeaderButton } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { ICONS } from '@/constants/icons';
import type { CryptoResult } from '@/utils/crypto';

/** The header's Export button for a finished scan, with its sheet. */
export function CryptoExport({ result }: { result: CryptoResult }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <HeaderButton icon={ICONS.download} label="Export" onPress={() => setOpen(true)} />
      <ExportSheet
        visible={open}
        onClose={() => setOpen(false)}
        source={{ type: 'crypto', id: result.id, raw: result.raw }}
        title={result.id}
      />
    </>
  );
}
