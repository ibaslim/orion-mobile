import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Keyboard, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { EntityCard, EntityCardPlaceholder } from '@/components/entity/entity-card';
import { HeaderButton, ModuleHeader } from '@/components/navigation/menu-header';
import { ExportSheet } from '@/components/report/export-sheet';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { NoResults } from '@/components/ui/no-results';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Tabs } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { Lookup } from '@/constants/lookups';
import { useLookup, type EarlierScan } from '@/hooks/use-lookup';
import { holdEntity, type ScanProgress } from '@/services/lookup';
import { timeLabel } from '@/utils/calendar';
import { toListExport, type Entity } from '@/utils/entity';

/** An Entity Lookup module, from the Figma design, with an empty state in place of its recent searches. */
export function LookupScreen({ lookup }: { lookup: Lookup }) {
  return (
    <ModuleGate module={lookup.module}>
      <LookupSearch lookup={lookup} />
    </ModuleGate>
  );
}

const keyOf = (entity: Entity) => entity.id;

function CardGap() {
  return <View className="h-2.5" />;
}

const takes = ({ long }: Lookup) => long?.takes ?? 'a minute';

function countLabel(count: number, { noun, limit }: Lookup): string {
  if (limit && count >= limit) return `Top ${count} matches`;
  return `${count} ${count === 1 ? noun.one : noun.many}`;
}

/** Results from an earlier scan say when it was, and can be scanned for again. */
function EarlierScanLine({ scannedAt, onScanAgain }: { scannedAt: string; onScanAgain: () => void }) {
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

/** Asked when the same was searched before, as on the web. Dismissing it stops the search. */
function ScanAgainDialog({ lookup, query, earlier }: { lookup: Lookup; query: string; earlier?: EarlierScan }) {
  const time = earlier?.scannedAt && timeLabel(earlier.scannedAt);
  return (
    <ConfirmDialog
      visible={!!earlier}
      title="Scan again?"
      message={`You already scanned “${query}”${time ? ` on ${time}` : ''}. A new scan can take ${takes(lookup)}.`}
      cancelLabel="Show last result"
      onCancel={() => earlier?.choose(false)}
      confirmLabel="Run new scan"
      onConfirm={() => earlier?.choose(true)}
      onClose={() => earlier?.choose()}
    />
  );
}

/** A scan that takes a while: how far it is, and that it needn't be waited for. */
function ScanStatus({ scan, lookup }: { scan: ScanProgress; lookup: Lookup }) {
  const hint = `This can take ${takes(lookup)}. If you leave, the scan goes on: search for the same thing later to see it.`;
  if (!lookup.long) {
    return (
      <View className="gap-0.5 px-1 pb-3">
        {/* No bar: these stay at 5% until they are done. */}
        <Text accessibilityLiveRegion="polite" className="text-sm font-semibold text-content">
          {scan.progress > 5 ? `Scanning, ${Math.round(scan.progress)}%` : 'Scanning'}
        </Text>
        <Text className="text-[13px] leading-[18px] text-content-muted">{hint}</Text>
      </View>
    );
  }
  return (
    <View className="mb-2.5 gap-2.5 rounded-2xl bg-surface p-4">
      <View className="flex-row items-baseline gap-3">
        <Text className="flex-1 text-sm font-semibold text-content">{scan.step}</Text>
        <Text className="text-sm font-semibold text-content">{`${Math.round(scan.progress)}%`}</Text>
      </View>
      <ProgressBar value={scan.progress} />
      <Text className="text-[13px] leading-[18px] text-content-muted">{hint}</Text>
    </View>
  );
}

function Searching({ rows }: { rows?: readonly string[] }) {
  return (
    <View accessibilityLabel="Searching" className="gap-2.5">
      <EntityCardPlaceholder rows={rows} />
      <EntityCardPlaceholder rows={rows} />
      <EntityCardPlaceholder rows={rows} />
    </View>
  );
}

const ALL = 'all';

/** The tabs over the records: all of them, then each group that has some. */
function tabsOf(entities: Entity[], groups: Lookup['groups'] = []) {
  const tabs = groups.flatMap(({ value, label }) => {
    const count = entities.filter(({ group }) => group === value).length;
    return count ? [{ value, label: `${label} ${count}` }] : [];
  });
  return tabs.length ? [{ value: ALL, label: `All ${entities.length}` }, ...tabs] : [];
}

function LookupSearch({ lookup }: { lookup: Lookup }) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();
  const { state, search, clear } = useLookup(lookup);
  const [group, setGroup] = useState(ALL);
  const [exporting, setExporting] = useState(false);
  const scan = state.status === 'loading' ? state.scan : undefined;
  const found = (state.status === 'done' ? state.entities : scan?.found) ?? [];
  const tabs = tabsOf(found, lookup.groups);
  // A tab can go while a scan runs, such as "Checking" once everything is checked.
  const tab = tabs.some(({ value }) => value === group) ? group : ALL;
  const results = tab === ALL ? found : found.filter((entity) => entity.group === tab);
  const notes = state.status === 'done' ? (state.notes ?? []) : [];
  const exported =
    lookup.exportsList && state.status === 'done' && found.length
      ? { query: state.query, ...toListExport(state.query, found, { title: lookup.module.title, groups: lookup.groups, notes }) }
      : null;

  const run = (text: string) => {
    const query = lookup.tidy ? lookup.tidy(text) : text;
    const reason = lookup.check?.(query);
    setProblem(reason);
    if (reason) return;
    Keyboard.dismiss();
    setText(query);
    setGroup(ALL);
    search(query);
  };
  const open = (entity: Entity) => {
    holdEntity(lookup.key, entity);
    router.push({ pathname: '/entity/[id]', params: { id: entity.id, lookup: lookup.key } });
  };
  const earlier =
    state.status === 'done' && state.scannedAt ? (
      <EarlierScanLine scannedAt={state.scannedAt} onScanAgain={() => search(state.query, true)} />
    ) : undefined;

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader
          title={lookup.module.title}
          actions={
            exported ? <HeaderButton icon={ICONS.download} label="Export" onPress={() => setExporting(true)} /> : null
          }
        />
        <View className="gap-1.5 px-3 pb-3">
          <SearchBar
            plain
            value={text}
            onChangeText={(value) => {
              setText(value);
              setProblem(undefined);
            }}
            onSubmit={run}
            onClear={() => {
              setText('');
              setProblem(undefined);
              clear();
            }}
            alwaysClearable={state.status !== 'idle'}
            placeholder={lookup.placeholder}
          />
          {problem ? (
            <Text accessibilityLiveRegion="polite" className="px-1 text-[13px] text-danger">
              {problem}
            </Text>
          ) : null}
        </View>
        {tabs.length ? (
          <View className="px-5">
            <Tabs options={tabs} value={tab} onChange={setGroup} prominent scroll />
          </View>
        ) : null}
      </View>
      <FlatList
        // Another tab starts at its top.
        key={tab}
        data={results}
        keyExtractor={keyOf}
        renderItem={({ item }) => <EntityCard entity={item} onPress={() => open(item)} />}
        ItemSeparatorComponent={CardGap}
        ListHeaderComponent={
          <>
            {scan ? <ScanStatus scan={scan} lookup={lookup} /> : null}
            {results.length ? (
              <Text
                accessibilityRole="header"
                className={`px-1 pt-1 text-sm font-semibold text-content ${earlier ? 'pb-2' : 'pb-3'}`}>
                {countLabel(results.length, lookup)}
              </Text>
            ) : null}
            {earlier}
            {notes.map((note) => (
              <Text key={note} className="px-1 pb-3 text-[13px] leading-[18px] text-content-muted">
                {note}
              </Text>
            ))}
          </>
        }
        ListEmptyComponent={
          state.status === 'loading' ? (
            <Searching rows={lookup.cardRows} />
          ) : state.status === 'error' ? (
            <SearchError error={state.error} onRetry={() => search(state.query, state.fresh)} />
          ) : state.status === 'done' ? (
            <NoResults title={`No ${lookup.noun.many} found`} description={lookup.noResults} />
          ) : (
            <EmptyState icon={lookup.module.icon} {...lookup.intro} />
          )
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          // Fills the screen, so the empty state can sit in the middle of it.
          flexGrow: 1,
          justifyContent: state.status === 'idle' ? 'center' : undefined,
          paddingHorizontal: 12,
          paddingTop: 12,
          paddingBottom: insets.bottom + 24,
        }}
      />
      <ScanAgainDialog
        lookup={lookup}
        query={state.status === 'loading' ? state.query : ''}
        earlier={state.status === 'loading' ? state.earlier : undefined}
      />
      {exported ? (
        <ExportSheet
          visible={exporting}
          onClose={() => setExporting(false)}
          source={{ type: lookup.key, id: exported.query, raw: exported.raw, list: exported.list }}
          title={exported.query}
        />
      ) : null}
    </View>
  );
}
