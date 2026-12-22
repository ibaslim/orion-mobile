import { View } from 'react-native';

import { Appear } from '@/components/ui/appear';
import { Icon, type IconTone } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { AppIcon } from '@/types/ui';

export type NoticeTone = 'info' | 'success' | 'error';

const tones: Record<NoticeTone, { icon: AppIcon; iconTone: IconTone; border: string; text: string }> = {
  info: { icon: ICONS.shield, iconTone: 'muted', border: 'border-field-border', text: 'text-content-muted' },
  success: { icon: ICONS.check, iconTone: 'primary', border: 'border-field-border', text: 'text-content' },
  error: { icon: ICONS.error, iconTone: 'danger', border: 'border-field-error', text: 'text-field-error' },
};

/** A message block for a form or screen: a status, a confirmation or an error that isn't tied to one field. */
export function Notice({ tone = 'info', children }: { tone?: NoticeTone; children: string }) {
  const style = tones[tone];
  return (
    <Appear
      from={-4}
      accessibilityLiveRegion="polite"
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      className={`flex-row items-start gap-2.5 rounded-xl border bg-field px-3.5 py-3 ${style.border}`}>
      <View className="pt-px">
        <Icon icon={style.icon} size={18} tone={style.iconTone} />
      </View>
      <Text className={`flex-1 text-[15px] leading-5 ${style.text}`}>{children}</Text>
    </Appear>
  );
}
