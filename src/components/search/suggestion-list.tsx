import { Pressable } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

/** The suggestion with the part the user typed in the main text colour and the rest muted. */
function Highlighted({ suggestion, typed }: { suggestion: string; typed: string }) {
  const start = suggestion.toLowerCase().indexOf(typed.toLowerCase());
  if (!typed || start < 0) return <Text className="text-content">{suggestion}</Text>;
  const end = start + typed.length;
  return (
    <>
      <Text className="text-content-muted">{suggestion.slice(0, start)}</Text>
      <Text className="font-medium text-content">{suggestion.slice(start, end)}</Text>
      <Text className="text-content-muted">{suggestion.slice(end)}</Text>
    </>
  );
}

/** Suggestions under the search bar; tapping one searches for it. */
export function SuggestionList({
  suggestions,
  typed,
  onSelect,
}: {
  suggestions: readonly string[];
  typed: string;
  onSelect: (query: string) => void;
}) {
  if (suggestions.length === 0) return null;

  return (
    <Appear from={-6} accessibilityLabel="Suggestions" className="rounded-2xl border border-border bg-surface px-2">
      {suggestions.map((suggestion, index) => (
        <Pressable
          key={suggestion}
          accessibilityRole="button"
          accessibilityLabel={`Search ${suggestion}`}
          onPress={() => onSelect(suggestion)}
          className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 active:bg-surface-muted ${index > 0 ? 'border-t border-border' : ''}`}>
          <Icon icon={ICONS.search} size={16} tone="muted" />
          <Text numberOfLines={1} className="flex-1 text-[15px]">
            <Highlighted suggestion={suggestion} typed={typed.trim()} />
          </Text>
        </Pressable>
      ))}
    </Appear>
  );
}
