import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { NodeMark, reportName, reportType } from '@/components/cti/node-mark';
import { MapCardFrame } from '@/components/geo/map-card';
import { FactRow } from '@/components/report/report-parts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { openGraph } from '@/lib/open-graph';
import { entityLabel, type GraphNode } from '@/utils/cti-graph';
import { formatCount } from '@/utils/numbers';
import { formatDate } from '@/utils/search-results';

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** "victim_organization" as "Victim organization". The plain role says nothing. */
function roleName(role: string | undefined): string | undefined {
  if (!role || role === 'mentioned_entity') return undefined;
  const words = role.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function dateName(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatDate(date);
}

function factsOf(node: GraphNode, links: number): { label: string; value: string }[] {
  const { kind, published, confidence, role, evidence, aliases } = node;
  const named = roleName(role);
  return [
    ...(published ? [{ label: 'Published', value: dateName(published) }] : []),
    ...(named ? [{ label: 'Role', value: named }] : []),
    ...(aliases.length ? [{ label: 'Also known as', value: aliases.slice(0, 3).join(', ') }] : []),
    { label: 'Links here', value: String(links) },
    ...(evidence ? [{ label: 'Evidence', value: formatCount(evidence) }] : []),
    ...(confidence ? [{ label: kind === 'report' ? 'Reliability' : 'Confidence', value: percent(confidence) }] : []),
  ];
}

type NodeCardProps = {
  node: GraphNode;
  /** How many nodes on the screen it is linked to. */
  links: number;
  /** The graph is already the one around it. */
  root: boolean;
  onClose: () => void;
};

/** The tapped node: what it is, its report, and the graph around it. */
export function NodeCard({ node, links, root, onClose }: NodeCardProps) {
  const { kind, name, category, summary, type, value } = node;
  const report = kind === 'report' ? reportType(category) : undefined;
  const kindName = kind === 'report' ? reportName(category) : kind === 'category' ? 'Category' : entityLabel(type);
  const facts = factsOf(node, links);
  const explore = root
    ? undefined
    : kind === 'report'
      ? () => openGraph({ kind: 'report', id: value }, name)
      : kind === 'entity'
        ? () => openGraph({ kind: 'entity', type, value }, name)
        : category
          ? () => openGraph({ kind: 'category', category }, name)
          : undefined;

  return (
    <MapCardFrame title={name} subtitle={kindName} dot={<NodeMark node={node} size={24} />} onClose={onClose}>
      {summary && summary !== name ? (
        <Text numberOfLines={3} className="pt-2 text-sm leading-5 text-content-muted">
          {summary}
        </Text>
      ) : null}
      <ScrollView className="-mx-4 mt-2 max-h-40 border-t border-border">
        {facts.map((fact, index) => (
          <FactRow key={fact.label} {...fact} last={index === facts.length - 1} />
        ))}
      </ScrollView>
      {report || explore ? (
        <View className="flex-row gap-2.5 pb-1 pt-1">
          {explore ? (
            <View className="flex-1">
              <Button label="Show its links" variant={report ? 'secondary' : 'primary'} onPress={explore} />
            </View>
          ) : null}
          {report ? (
            <View className="flex-1">
              <Button
                label="Open report"
                onPress={() => router.push({ pathname: '/report/[type]/[id]', params: { type: report, id: value } })}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </MapCardFrame>
  );
}
