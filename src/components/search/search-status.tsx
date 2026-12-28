import { View } from 'react-native';

import { ResultCardPlaceholder } from '@/components/search/result-card';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { getErrorMessage, isApiError } from '@/services/api';

export function searchErrorText(error: unknown): { title: string; message: string } {
  if (isApiError(error) && (error.kind === 'network' || error.kind === 'timeout')) {
    return { title: 'You’re offline', message: 'Check your connection and try again.' };
  }
  return { title: 'Search didn’t work', message: getErrorMessage(error) };
}

/** Where the first results will appear. */
export function SearchLoading() {
  return (
    <View accessibilityLabel="Searching" className="gap-3">
      <ResultCardPlaceholder />
      <ResultCardPlaceholder />
      <ResultCardPlaceholder />
    </View>
  );
}

export function SearchError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { title, message } = searchErrorText(error);
  return (
    <Appear className="gap-4 rounded-2xl border border-border bg-surface p-5">
      <View className="gap-1">
        <Text className="text-base font-semibold text-content">{title}</Text>
        <Text className="text-sm leading-5 text-content-muted">{message}</Text>
      </View>
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </Appear>
  );
}

/** A title and a line under it, where results would be: nothing found, or nothing searched yet. */
export function SearchMessage({ title, message }: { title: string; message: string }) {
  return (
    <Appear className="gap-1 px-1 pt-4">
      <Text className="text-base font-semibold text-content">{title}</Text>
      <Text className="text-sm leading-5 text-content-muted">{message}</Text>
    </Appear>
  );
}
