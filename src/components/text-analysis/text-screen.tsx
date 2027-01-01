import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { EntityCardPlaceholder } from '@/components/entity/entity-card';
import { SectionTitle } from '@/components/lookup/check-parts';
import { PasteForm } from '@/components/lookup/paste-form';
import { HeaderButton, ModuleHeader } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { SearchError } from '@/components/search/search-status';
import { RESULT_ROWS, TextResult } from '@/components/text-analysis/text-result';
import { FormScrollView } from '@/components/ui/form-scroll-view';
import { ICONS } from '@/constants/icons';
import { TEXT_ANALYSIS } from '@/constants/lookups';
import { useCheck } from '@/hooks/use-check';
import { analyzeText } from '@/services/text-analysis';
import { MAX_TEXT, textVerdict, toTextExport } from '@/utils/text-analysis';

/** Entity Lookup > Text Analysis: whether a message looks like spam, and whether its links are harmful. */
export function TextScreen() {
  return (
    <ModuleGate module={TEXT_ANALYSIS}>
      <Checker />
    </ModuleGate>
  );
}

function Checker() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [exporting, setExporting] = useState(false);
  const { state, run, clear } = useCheck(analyzeText);

  const change = (next: string) => {
    setText(next);
    // The result is of the text as it was.
    if (state.status !== 'idle') clear();
  };
  const result = state.status === 'done' ? state : null;

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={TEXT_ANALYSIS.title}
          actions={
            result ? <HeaderButton icon={ICONS.download} label="Export" onPress={() => setExporting(true)} /> : null
          }
        />
      </View>
      <FormScrollView contentContainerStyle={{ gap: 10, padding: 12, paddingBottom: insets.bottom + 24 }}>
        <PasteForm
          label="Text"
          hint={
            text.length > MAX_TEXT - 500
              ? `${text.length} of ${MAX_TEXT} characters`
              : 'Spam classification and URL reputation checks run together.'
          }
          placeholder="Paste a text message, email or chat"
          value={text}
          onChange={change}
          tidyPaste={(pasted) => pasted.slice(0, MAX_TEXT)}
          maxLength={MAX_TEXT}
          action="Analyze"
          checking={state.status === 'loading'}
          onSubmit={() => run(text)}
        />
        {state.status === 'error' ? (
          <SearchError error={state.error} onRetry={() => run(state.input)} />
        ) : state.status !== 'idle' ? (
          <View className="gap-2.5">
            <SectionTitle title="Result" />
            {result ? (
              <TextResult report={result.report} />
            ) : (
              <View accessibilityLabel="Checking">
                <EntityCardPlaceholder rows={RESULT_ROWS} />
              </View>
            )}
          </View>
        ) : null}
      </FormScrollView>
      {result ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: 'text-analysis', id: '', raw: toTextExport(result.input, result.report) }}
          title={textVerdict(result.report).verdict}
        />
      ) : null}
    </View>
  );
}
