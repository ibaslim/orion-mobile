import { useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useState, type ReactNode } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';

import { ModuleGate } from '@/components/access/module-gate';
import { GraphCanvas } from '@/components/cti/graph-canvas';
import { NodeCard } from '@/components/cti/node-card';
import { ModuleHeader } from '@/components/navigation/menu-header';
import { SearchBar } from '@/components/search/search-bar';
import { SearchError } from '@/components/search/search-status';
import { Appear } from '@/components/ui/appear';
import { EmptyState } from '@/components/ui/empty-state';
import { Pulse } from '@/components/ui/pulse';
import { Tabs } from '@/components/ui/tabs';
import { Text } from '@/components/ui/text';
import { GRAPH_CATEGORIES, GRAPH_LIMITS, GRAPH_TABS, type GraphCategory } from '@/constants/cti-graph';
import { CTI_GRAPH } from '@/constants/modules';
import { useCtiGraph } from '@/hooks/use-cti-graph';
import { useTransitionDone } from '@/hooks/use-transition-done';
import { focusFrom } from '@/lib/open-graph';
import { getErrorMessage } from '@/services/api';
import { graphSummary, type CtiGraph, type GraphNode, type GraphQuery } from '@/utils/cti-graph';

/** Analysis > CTI Graph: how reports, and what they mention, are linked. */
export default function CtiGraphScreen() {
  return (
    <ModuleGate module={CTI_GRAPH}>
      <CtiGraphHome />
    </ModuleGate>
  );
}

/** From the menu it has a search and the categories; opened around something, only its name. */
function CtiGraphHome() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ around?: string; value?: string; name?: string }>();
  const focus = focusFrom(params);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<GraphCategory | 'all'>('all');
  const query: GraphQuery = focus ?? (search ? { kind: 'search', text: search, category } : { kind: 'category', category });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ paddingBottom: insets.bottom }} className="flex-1 bg-page">
        <View style={{ paddingTop: insets.top }} className={focus ? 'border-b border-border bg-surface' : 'bg-surface'}>
          <ModuleHeader title={!focus ? CTI_GRAPH.title : focus.kind === 'category' ? `${params.name || params.value} reports` : `Links of ${params.name || params.value}`} />
          {focus ? null : (
            <>
              <View className="px-3 pb-1">
                <SearchBar
                  plain
                  value={text}
                  onChangeText={setText}
                  onSubmit={(next) => {
                    Keyboard.dismiss();
                    setSearch(next);
                  }}
                  onClear={() => {
                    setText('');
                    setSearch('');
                  }}
                  alwaysClearable={search !== ''}
                  placeholder="Domain, IP, email, actor or CVE"
                />
              </View>
              <View className="px-5">
                <Tabs options={GRAPH_TABS} value={category} scroll onChange={setCategory} />
              </View>
            </>
          )}
        </View>
        <GraphPanel key={JSON.stringify(query)} query={query} />
      </View>
    </GestureHandlerRootView>
  );
}

/** Where the points will be, while the first ones load. */
function GraphPlaceholder() {
  return (
    <Pulse accessible accessibilityLabel="Loading the graph" className="flex-1 items-center justify-center pb-16">
      <View className="size-72">
        <View className="absolute left-[122px] top-[122px] size-11 rounded-full bg-skeleton" />
        {Array.from({ length: 10 }, (_, index) => {
          const angle = (index / 10) * 2 * Math.PI;
          return (
            <View
              key={index}
              style={{ left: 130 + Math.cos(angle) * 122, top: 130 + Math.sin(angle) * 122 }}
              className="absolute size-7 rounded-full bg-skeleton"
            />
          );
        })}
      </View>
    </Pulse>
  );
}

const nothing = (query: GraphQuery): { title: string; description: string } => {
  if (query.kind === 'search') {
    const category = GRAPH_CATEGORIES.find(({ key }) => key === query.category);
    return category
      ? { title: `Nothing in ${category.label} for “${query.text}”`, description: 'Try another category, or All.' }
      : { title: `Nothing found for “${query.text}”`, description: 'Try part of a domain, an IP address, an actor or a CVE.' };
  }
  if (query.kind === 'report') {
    return { title: 'No links yet', description: 'This report shares nothing with other reports so far.' };
  }
  return { title: 'No links yet', description: 'No report is linked to this so far.' };
};

function GraphPanel({ query }: { query: GraphQuery }) {
  const [limit, setLimit] = useState<number>(GRAPH_LIMITS[0]);
  const { graph: loaded, loading, error, retry } = useCtiGraph(query, limit);
  const [frame, setFrame] = useState<{ width: number; height: number }>();
  const [selected, setSelected] = useState<GraphNode>();
  // Drawing it while the screen slides in would make the slide stutter.
  const arrived = useTransitionDone();
  const ready = arrived && frame ? loaded : undefined;
  // Drawing a hundred points takes a moment: what is on the screen stays, and can be used, until they are ready.
  // The first graph isn't put off: that waits for as long as anything else, such as the map's download, is busy.
  const drawn = useDeferredValue(ready);
  const graph = drawn ?? ready;

  if (error !== undefined && !loaded) {
    return (
      <View className="p-3">
        <SearchError error={error} onRetry={retry} />
      </View>
    );
  }
  const inFrame = (children: ReactNode) => (
    <View
      className="flex-1 overflow-hidden"
      onLayout={({ nativeEvent: { layout } }) =>
        setFrame((known) => known ?? { width: layout.width, height: layout.height })
      }>
      {children}
    </View>
  );
  if (!graph || !frame) return inFrame(<GraphPlaceholder />);
  if (!graph.nodes.length) {
    return inFrame(
      <View className="flex-1 justify-center">
        <EmptyState icon={CTI_GRAPH.icon} {...nothing(query)} />
      </View>,
    );
  }

  // More of the same may have loaded since it was tapped.
  const open = selected && graph.nodes.find(({ id }) => id === selected.id);
  const next = GRAPH_LIMITS.find((size) => size > limit);
  return inFrame(
    <>
      <Appear key={`${graph.nodes.length} ${graph.links.length}`} from={0} className="flex-1">
        <GraphCanvas
          graph={graph}
          frame={frame}
          selected={open}
          onSelect={(node) => {
            Keyboard.dismiss();
            setSelected(node);
          }}
        />
      </Appear>
      <View pointerEvents="box-none" className="absolute inset-x-3 bottom-3">
        {open ? (
          <NodeCard
            key={open.id}
            node={open}
            links={graph.links.filter(({ from, to }) => from === open.id || to === open.id).length}
            root={query.kind !== 'search' && graph.roots.length === 1 && graph.roots[0] === open.id}
            onClose={() => setSelected(undefined)}
          />
        ) : (
          <GraphFooter
            graph={graph}
            loading={loading || graph !== loaded}
            problem={error === undefined ? undefined : getErrorMessage(error)}
            onMore={error !== undefined ? retry : graph.more && next ? () => setLimit(next) : undefined}
          />
        )}
      </View>
    </>,
  );
}

type FooterProps = {
  graph: CtiGraph;
  loading: boolean;
  problem?: string;
  /** Asks for more reports, or again after a failure. */
  onMore?: () => void;
};

/** How much is on the screen, and a way to more of it. */
function GraphFooter({ graph, loading, problem, onMore }: FooterProps) {
  const spinner = useCSSVariable('--color-content-muted');
  const summary = graphSummary(graph);
  return (
    <View
      accessibilityLiveRegion="polite"
      className="min-h-12 max-w-full flex-row items-center gap-3 self-center rounded-full border border-border bg-surface px-5 py-2">
      <Text className="shrink text-sm text-content">
        {problem ?? (graph.hidden ? `${summary}. ${graph.hidden} more left out` : summary)}
      </Text>
      {loading ? (
        <ActivityIndicator
          size="small"
          accessibilityLabel="Loading more"
          color={typeof spinner === 'string' ? spinner : undefined}
        />
      ) : onMore ? (
        <Pressable accessibilityRole="button" hitSlop={14} onPress={onMore} className="active:opacity-60">
          <Text className="text-sm font-bold text-primary">{problem ? 'Try again' : 'Show more'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
