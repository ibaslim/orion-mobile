import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { AppIcon } from '@/types/ui';

type EmptyStateProps = {
  /** The section's own icon, e.g. `WANTED_LIST.icon`, or one from `ICONS`. */
  icon: AppIcon;
  title: string;
  description?: string;
  /** Shown under the text, such as a button. */
  children?: ReactNode;
};

/**
 * What a section shows while it has nothing to list, such as before a search: its icon in a circle over
 * a title and a line of help. As tall as its content, so it fits a screen, a card or a list's header.
 */
export function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  return (
    <Appear className="items-center gap-5 px-6 py-12">
      <View className="size-20 items-center justify-center rounded-full border border-border bg-surface">
        <Icon icon={icon} size={36} tone="primary" />
      </View>
      <View className="items-center gap-1.5">
        <Text accessibilityRole="header" className="text-center text-lg font-semibold text-content">
          {title}
        </Text>
        {description ? (
          <Text className="max-w-80 text-center text-[15px] leading-5 text-content-muted">{description}</Text>
        ) : null}
      </View>
      {children}
    </Appear>
  );
}
