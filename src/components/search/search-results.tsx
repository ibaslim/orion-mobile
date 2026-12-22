import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { ResultCard, ResultCardPlaceholder, ResultRow } from '@/components/search/result-card';
import { Chip, sectionCount } from '@/components/search/section-chips';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { SearchSection } from '@/hooks/use-consolidated-search';
import type { SearchSectionKey } from '@/types/search';
import type { SearchResult } from '@/utils/search-results';

/** Cards a panel shows before "See More", and at most after it, as the web app's grouped results. */
const PREVIEW_COUNT = 2;
const EXPANDED_COUNT = 30;

/**
 * A group of results, as the web app's Deep Search panels: a tinted box with the group's name, its
 * result count and "Explore" (which opens the whole section), holding white cards.
 */
function Panel({
  heading,
  subtitle,
  onExplore,
  children,
}: {
  heading: string;
  subtitle: string;
  onExplore?: () => void;
  children: ReactNode;
}) {
  return (
    <View className="gap-3 rounded-3xl border border-border bg-surface-muted p-3">
      <View className="flex-row items-center gap-3 px-1 pt-1">
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" className="text-[15px] font-semibold text-content">
            {heading}
          </Text>
          <Text className="text-xs text-content-muted">{subtitle}</Text>
        </View>
        {onExplore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Explore ${heading}`}
            hitSlop={8}
            onPress={onExplore}
            className="flex-row items-center gap-1 rounded-lg py-1 pl-2 pr-1 active:bg-surface-muted">
            <Text className="text-[13px] font-semibold text-sky-700 dark:text-sky-400">Explore</Text>
            <Icon icon={ICONS.chevronRight} size={14} tone="primary" />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** The first two cards, then "See More" / "See Less", as each web app panel does. */
function Expandable({ results }: { results: SearchResult[] }) {
  const [expanded, setExpanded] = useState(false);
  const shown = results.slice(0, expanded ? EXPANDED_COUNT : PREVIEW_COUNT);
  return (
    <>
      {shown.map((result, index) =>
        // The first cards arrive with their panel; those "See More" adds fade in.
        index < PREVIEW_COUNT ? (
          <ResultCard key={result.id} result={result} />
        ) : (
          <ResultRow key={result.id} index={index - PREVIEW_COUNT} result={result} />
        ),
      )}
      {results.length > PREVIEW_COUNT ? (
        <View className="items-center">
          <Button label={expanded ? 'See Less' : 'See More'} variant="link" onPress={() => setExpanded((open) => !open)} />
        </View>
      ) : null}
    </>
  );
}

/** "100+" past a hundred, as the web app counts threat types. */
const capped = (count: number) => (count >= 100 ? '100+' : String(count));

/**
 * The IP Threat Report panel (Compromise Monitoring), first as on the web: a chip per threat type
 * with its count, which narrows the cards to that type.
 */
function ThreatReport({ section, onExplore }: { section: SearchSection; onExplore: () => void }) {
  const [type, setType] = useState<string | null>(null);
  const counts = new Map<string, number>();
  for (const result of section.results) {
    const threat = result.body.kind === 'compromise' ? result.body.threat : undefined;
    if (threat) counts.set(threat, (counts.get(threat) ?? 0) + 1);
  }
  const results = type
    ? section.results.filter((result) => result.body.kind === 'compromise' && result.body.threat === type)
    : section.results;

  return (
    <Panel heading={section.heading} subtitle="Curated threat findings grouped for quick review." onExplore={onExplore}>
      {counts.size > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerClassName="gap-2">
          {[...counts].map(([label, count]) => (
            <Chip
              key={label}
              label={label}
              count={capped(count)}
              selected={type === label}
              onPress={() => setType((current) => (current === label ? null : label))}
            />
          ))}
        </ScrollView>
      ) : null}
      <Expandable key={type ?? 'all'} results={results} />
    </Panel>
  );
}

/**
 * Deep Search results grouped by model, as the web app shows them: the IP Threat Report first, then
 * one panel per section in the web app's order, each with two cards, "See More" and "Explore".
 */
export function AllResults({
  sections,
  onOpenSection,
}: {
  sections: SearchSection[];
  onOpenSection: (key: SearchSectionKey) => void;
}) {
  return (
    <View className="gap-4">
      {sections.map((section) =>
        section.key === 'defacement_model' ? (
          <ThreatReport key={section.key} section={section} onExplore={() => onOpenSection(section.key)} />
        ) : (
          <Panel
            key={section.key}
            heading={section.heading}
            subtitle={`Result count ${sectionCount(section)}`}
            onExplore={() => onOpenSection(section.key)}>
            <Expandable results={section.results} />
          </Panel>
        ),
      )}
    </View>
  );
}

/** A section's name and count above its cards, when the cards are rows of Home's list. */
export function SectionHeading({ section }: { section: SearchSection }) {
  return (
    <View className="flex-row items-baseline justify-between gap-3 px-1">
      <Text accessibilityRole="header" className="text-[15px] font-semibold text-content">
        {section.heading}
      </Text>
      <Text className="text-xs text-content-muted">Result count {sectionCount(section)}</Text>
    </View>
  );
}

/** Sections whose footer counts loaded out of total and says when the list ends, as the web app's IOC tab. */
const COUNTED: ReadonlySet<SearchSectionKey> = new Set(['stealer_model', 'threat_model']);

/**
 * Under a section's cards in Home's list. While more can come, two card skeletons stand where the
 * next cards will appear: the next page is already being fetched as the list nears its end, so
 * there is nothing to press. If that fetch fails, "Try again". IOC's tabs also show how many are
 * loaded out of the total ("20/134") and "No More Results" at the end, as the web app does.
 */
export function LoadMoreFooter({
  section,
  shown,
  hasMore,
  failed,
  onRetry,
}: {
  section: SearchSection;
  /** Cards drawn so far: the list reveals the stored ones a few dozen at a time. */
  shown: number;
  /** Stored cards not drawn yet, or more pages on the server. */
  hasMore: boolean;
  /** Fetching the next page failed. */
  failed: boolean;
  onRetry: () => void;
}) {
  const counted = COUNTED.has(section.key);
  const progress = `${shown}/${Math.max(section.total ?? 0, section.results.length)}`;
  return (
    <View className="gap-3">
      {failed ? (
        <View className="items-center gap-1">
          <Text className="text-sm text-content-muted">Couldn’t load more results.</Text>
          <Button label="Try again" variant="link" onPress={onRetry} />
        </View>
      ) : hasMore ? (
        <View accessibilityLabel="Loading more results" className="gap-3">
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
        </View>
      ) : counted ? (
        <Text className="text-center text-sm text-content-muted">No More Results</Text>
      ) : null}
      {counted ? <Text className="text-center text-xs text-content-muted">{progress}</Text> : null}
    </View>
  );
}
