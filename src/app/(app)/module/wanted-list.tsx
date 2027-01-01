import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModuleGate } from '@/components/access/module-gate';
import { EntityCard, EntityCardPlaceholder } from '@/components/entity/entity-card';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { PreviousScanDialog } from '@/components/search/previous-scan-dialog';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { EmptyState } from '@/components/ui/empty-state';
import { NoResults } from '@/components/ui/no-results';
import { Text } from '@/components/ui/text';
import { WANTED_LIST } from '@/constants/modules';
import { useScan } from '@/hooks/use-scan';
import { dropEntity, holdEntity, searchWantedList, WANTED_LIMIT } from '@/services/wanted-list';
import type { Entity } from '@/utils/entity';

/** Entity Lookup > Wanted List, from the Figma design, with an empty state in place of its recent searches. */
export default function WantedListScreen() {
  return (
    <ModuleGate module={WANTED_LIST}>
      <WantedListSearch />
    </ModuleGate>
  );
}

const keyOf = (entity: Entity) => entity.id;

function CardGap() {
  return <View className="h-2.5" />;
}

function countLabel(count: number): string {
  if (count >= WANTED_LIMIT) return `Top ${count} matches`;
  return `${count} ${count === 1 ? 'entity' : 'entities'}`;
}

function openEntity(entity: Entity) {
  holdEntity(entity);
  router.push({ pathname: '/entity/[id]', params: { id: entity.id } });
}

function WantedListSearch() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const { state, scan, retry, clear, runAgain, showPrevious } = useScan({ run: searchWantedList });
  const results = state.status === 'done' ? state.result : [];

  // The opened record is only kept while this screen is.
  useEffect(() => dropEntity, []);

  const run = (query: string) => {
    Keyboard.dismiss();
    setText(query);
    scan(query);
  };

  return (
    <View className="flex-1 bg-page">
      <View style={{ paddingTop: insets.top }} className="bg-surface">
        <ModuleHeader title={WANTED_LIST.title} />
        <View className="px-3 pb-3">
          <SearchBar
            plain
            value={text}
            onChangeText={setText}
            onSubmit={run}
            onClear={() => {
              setText('');
              clear();
            }}
            alwaysClearable={state.status !== 'idle'}
            placeholder="Search a name or alias"
          />
        </View>
      </View>
      <FlatList
        data={results}
        keyExtractor={keyOf}
        renderItem={({ item }) => <EntityCard entity={item} onPress={() => openEntity(item)} />}
        ItemSeparatorComponent={CardGap}
        ListHeaderComponent={
          results.length ? (
            <Text accessibilityRole="header" className="px-1 pb-3 pt-1 text-sm font-semibold text-content">
              {countLabel(results.length)}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          state.status === 'loading' || state.status === 'confirm' ? (
            <View accessibilityLabel="Searching" className="gap-2.5">
              <EntityCardPlaceholder />
              <EntityCardPlaceholder />
              <EntityCardPlaceholder />
            </View>
          ) : state.status === 'error' ? (
            <SearchError error={state.error} onRetry={retry} />
          ) : state.status === 'done' ? (
            <NoResults title="No entities found" description="Try the full name or a known alias." />
          ) : (
            <EmptyState
              icon={WANTED_LIST.icon}
              title="Search the wanted list"
              description="Enter a name or alias to look someone up."
            />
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
      <PreviousScanDialog state={state} onRunAgain={runAgain} onShowPrevious={showPrevious} />
    </View>
  );
}
