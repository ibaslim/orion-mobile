import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Keyboard, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { EntityCard, EntityCardPlaceholder } from '@/components/entity/entity-card';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { EmptyState } from '@/components/ui/empty-state';
import { NoResults } from '@/components/ui/no-results';
import { Text } from '@/components/ui/text';
import type { Lookup } from '@/constants/lookups';
import { useLookup } from '@/hooks/use-lookup';
import { holdEntity } from '@/services/lookup';
import { formatDay } from '@/utils/calendar';
import type { Entity } from '@/utils/entity';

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

function countLabel(count: number, { noun, limit }: Lookup): string {
  if (limit && count >= limit) return `Top ${count} matches`;
  return `${count} ${count === 1 ? noun.one : noun.many}`;
}

/** "31 Dec 2026, 15:10". */
function timeLabel(value: string): string | undefined {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${formatDay(date)}, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

/** Results from an earlier scan say when it was, and can be scanned for again. */
function EarlierScan({ scannedAt, onScanAgain }: { scannedAt: string; onScanAgain: () => void }) {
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

function Searching({ progress, rows }: { progress?: number; rows?: readonly string[] }) {
  return (
    <View accessibilityLabel="Searching" className="gap-2.5">
      {progress === undefined ? null : (
        <View accessibilityLiveRegion="polite" className="gap-0.5 px-1 pb-1">
          {/* It stays at 5% while the scan waits for its turn. */}
          <Text className="text-sm font-semibold text-content">
            {progress > 5 ? `Scanning, ${Math.round(progress)}%` : 'Scanning'}
          </Text>
          <Text className="text-[13px] leading-[18px] text-content-muted">
            This can take a minute. If you leave, the scan goes on: search for the same thing later to see it.
          </Text>
        </View>
      )}
      <EntityCardPlaceholder rows={rows} />
      <EntityCardPlaceholder rows={rows} />
      <EntityCardPlaceholder rows={rows} />
    </View>
  );
}

function LookupSearch({ lookup }: { lookup: Lookup }) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();
  const { state, search, clear } = useLookup(lookup);
  const results = state.status === 'done' ? state.entities : [];

  const run = (query: string) => {
    const reason = lookup.check?.(query);
    setProblem(reason);
    if (reason) return;
    Keyboard.dismiss();
    setText(query);
    search(query);
  };
  const open = (entity: Entity) => {
    holdEntity(lookup.key, entity);
    router.push({ pathname: '/entity/[id]', params: { id: entity.id, lookup: lookup.key } });
  };
  const earlier =
    state.status === 'done' && state.scannedAt ? (
      <EarlierScan scannedAt={state.scannedAt} onScanAgain={() => search(state.query, true)} />
    ) : undefined;

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader title={lookup.module.title} />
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
      </View>
      <FlatList
        data={results}
        keyExtractor={keyOf}
        renderItem={({ item }) => <EntityCard entity={item} onPress={() => open(item)} />}
        ItemSeparatorComponent={CardGap}
        ListHeaderComponent={
          results.length ? (
            <>
              <Text
                accessibilityRole="header"
                className={`px-1 pt-1 text-sm font-semibold text-content ${earlier ? 'pb-2' : 'pb-3'}`}>
                {countLabel(results.length, lookup)}
              </Text>
              {earlier}
            </>
          ) : (
            earlier
          )
        }
        ListEmptyComponent={
          state.status === 'loading' ? (
            <Searching progress={state.progress} rows={lookup.cardRows} />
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
    </View>
  );
}
