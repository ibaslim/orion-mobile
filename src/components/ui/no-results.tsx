import { View } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';

/**
 * What a search that found nothing shows, from the Figma design: a card where its first result would
 * be. For a section with nothing searched yet, use `EmptyState`.
 */
export function NoResults({ title, description }: { title: string; description?: string }) {
  return (
    <Appear className="items-center gap-4 rounded-2xl bg-surface px-6 py-9">
      <Icon icon={ICONS.folder} size={32} tone="muted" />
      <View className="items-center gap-1">
        <Text accessibilityRole="header" className="text-center text-lg font-semibold text-content">
          {title}
        </Text>
        {description ? <Text className="text-center text-sm leading-5 text-content-muted">{description}</Text> : null}
      </View>
    </Appear>
  );
}
