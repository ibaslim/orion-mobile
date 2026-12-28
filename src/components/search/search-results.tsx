import { View } from 'react-native';

import { ResultCardPlaceholder } from '@/components/search/result-card';
import { sectionCount } from '@/components/search/section-chips';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { SearchSection } from '@/hooks/use-consolidated-search';
import type { SearchSectionKey } from '@/types/search';

/** A section's name and count above its cards, when the cards are rows of a list. */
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
 * Under a section's cards in a list. While more can come, two card skeletons stand where the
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
