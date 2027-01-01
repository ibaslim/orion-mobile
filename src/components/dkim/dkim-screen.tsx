import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { DomainResult, SELECTOR_ROWS } from '@/components/dkim/domain-result';
import { EmailResult } from '@/components/dkim/email-result';
import { EntityCardPlaceholder } from '@/components/entity/entity-card';
import { HeaderButton, ModuleHeader } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormScrollView } from '@/components/ui/form-scroll-view';
import { Tabs } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ICONS } from '@/constants/icons';
import { DKIM_CHECKER } from '@/constants/lookups';
import { useDomainCheck, useEmailCheck } from '@/hooks/use-dkim';
import { toast } from '@/services/toast';
import { domainProblem, mailHeaders, toDkimExport, toSelector } from '@/utils/dkim';
import { toDomain } from '@/utils/domain';

const TABS = [
  { value: 'domain', label: 'Domain' },
  { value: 'email', label: 'Email headers' },
] as const;

type Tab = (typeof TABS)[number]['value'];

/** Entity Lookup > DKIM Checker, with the web's two parts: a domain's records and an email's headers. */
export function DkimScreen() {
  return (
    <ModuleGate module={DKIM_CHECKER}>
      <Checker />
    </ModuleGate>
  );
}

function Loading({ rows, next }: { rows: readonly string[]; next?: readonly string[] }) {
  return (
    <View accessibilityLabel="Checking" className="gap-2.5">
      <EntityCardPlaceholder rows={rows} />
      <EntityCardPlaceholder rows={next} />
      <EntityCardPlaceholder rows={next} />
    </View>
  );
}

type EmailTabProps = {
  check: ReturnType<typeof useEmailCheck>;
  /** Kept by the screen, so it is still there after a look at the other tab. */
  source: string;
  onChange: (source: string) => void;
};

function EmailTab({ check, source, onChange }: EmailTabProps) {
  const { state, run, clear } = check;
  const [problem, setProblem] = useState<string>();

  const change = (text: string) => {
    onChange(text);
    setProblem(undefined);
    if (state.status !== 'idle') clear();
  };
  const paste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      // Only the headers are used, and an email with attachments is too much text for the field.
      if (text) change(mailHeaders(text) || text.slice(0, 5_000));
      else toast.failure('Nothing to paste');
    } catch {
      toast.failure('Couldn’t paste');
    }
  };
  const submit = () => {
    const headers = mailHeaders(source);
    if (!headers) {
      setProblem('These aren’t an email’s headers. Copy its original source, from the top.');
      return;
    }
    Keyboard.dismiss();
    run(headers);
  };

  return (
    <View className="gap-4">
      <View className="gap-3 rounded-2xl bg-surface p-4">
        <TextField
          label="Email headers"
          hint="In your mail app, open the email, choose “Show original” or “View source”, and copy the text. Only its headers are sent, not the message."
          error={problem}
          multiline
          value={source}
          onChangeText={change}
          placeholder="Received: from…"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          className="max-h-48 font-mono text-xs"
        />
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            {source ? (
              <Button label="Clear" variant="secondary" onPress={() => change('')} />
            ) : (
              <Button label="Paste" variant="secondary" onPress={() => void paste()} />
            )}
          </View>
          <View className="flex-1">
            <Button label="Check" onPress={submit} disabled={!source.trim()} loading={state.status === 'loading'} />
          </View>
        </View>
      </View>
      {state.status === 'loading' ? (
        <Loading rows={['DKIM', 'SPF', 'DMARC']} />
      ) : state.status === 'error' ? (
        <SearchError error={state.error} onRetry={() => run(state.headers)} />
      ) : state.status === 'done' ? (
        <EmailResult report={state.report} />
      ) : null}
    </View>
  );
}

function Checker() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('domain');
  const [domainText, setDomainText] = useState('');
  const [selectorText, setSelectorText] = useState('');
  const [problem, setProblem] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const domainCheck = useDomainCheck();
  const emailCheck = useEmailCheck();
  const [emailSource, setEmailSource] = useState('');
  const { state } = domainCheck;

  const run = () => {
    const domain = toDomain(domainText);
    const selector = toSelector(selectorText);
    const reason = domainProblem(domain, selector);
    setProblem(reason);
    if (reason) return;
    Keyboard.dismiss();
    setDomainText(domain);
    setSelectorText(selector);
    domainCheck.run(domain, selector);
  };

  const onDomain = tab === 'domain';
  const result = state.status === 'done' ? state : null;
  const settled = result?.selectors.every(({ status }) => status === 'done' || status === 'error');

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={DKIM_CHECKER.title}
          actions={
            onDomain && settled ? (
              <HeaderButton icon={ICONS.download} label="Export" onPress={() => setExporting(true)} />
            ) : null
          }
        />
        <View className="px-5">
          <Tabs options={TABS} value={tab} onChange={setTab} prominent scroll />
        </View>
        {onDomain ? (
          <View className="gap-2 border-b border-border p-3">
            <SearchBar
              plain
              label="Domain"
              icon={ICONS.domain}
              value={domainText}
              onChangeText={(text) => {
                setDomainText(text);
                setProblem(undefined);
              }}
              onSubmit={run}
              onClear={() => {
                setDomainText('');
                setProblem(undefined);
                domainCheck.clear();
              }}
              alwaysClearable={state.status !== 'idle'}
              placeholder="Domain, like example.com"
            />
            <SearchBar
              plain
              allowEmpty
              label="Selector"
              icon={ICONS.key}
              value={selectorText}
              onChangeText={(text) => {
                setSelectorText(text);
                setProblem(undefined);
              }}
              onSubmit={run}
              onClear={() => {
                setSelectorText('');
                setProblem(undefined);
              }}
              placeholder="Selector (optional)"
            />
            {problem ? (
              <Text accessibilityLiveRegion="polite" className="px-1 text-[13px] text-danger">
                {problem}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      <FormScrollView
        key={tab}
        contentContainerStyle={{
          // Fills the screen, so the empty state can sit in the middle of it.
          flexGrow: 1,
          justifyContent: onDomain && state.status === 'idle' ? 'center' : undefined,
          padding: 12,
          paddingBottom: insets.bottom + 24,
        }}>
        {!onDomain ? (
          <EmailTab check={emailCheck} source={emailSource} onChange={setEmailSource} />
        ) : state.status === 'loading' ? (
          <Loading rows={['DMARC', 'SPF']} next={SELECTOR_ROWS} />
        ) : state.status === 'error' ? (
          <SearchError error={state.error} onRetry={() => domainCheck.run(state.domain, state.selector)} />
        ) : state.status === 'done' ? (
          <DomainResult
            domain={state.domain}
            report={state.report}
            selectors={state.selectors}
            onRetry={domainCheck.retry}
          />
        ) : (
          <EmptyState
            icon={DKIM_CHECKER.icon}
            title="Check a domain’s email protection"
            description="Enter a domain to see its DKIM, SPF and DMARC records, which show whether forged email can be told apart."
          />
        )}
      </FormScrollView>
      {result ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: 'dkim', id: result.domain, raw: toDkimExport(result.domain, result.report, result.selectors) }}
          title={result.domain}
        />
      ) : null}
    </View>
  );
}
