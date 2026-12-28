import { View } from 'react-native';

import { LICENSE_LABELS } from '@/components/account/account-card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useAccessUser } from '@/hooks/use-access';
import { useBranding } from '@/hooks/use-branding';
import { isMaintainer, type AccessDecision } from '@/utils/access';

export type AccessDenial = Exclude<AccessDecision, { allowed: true }>;

/**
 * The subscription is the organisation's: maintainers manage it in Billing on the web, everyone else
 * asks them. The app doesn't sell it, so it never points to a payment page.
 */
function subscriptionText(name: string, appName: string, expired: boolean, maintainer: boolean): { title: string; message: string } {
  const state = expired
    ? 'Your organisation’s subscription has expired.'
    : 'Your organisation doesn’t have an active subscription.';
  const next = maintainer ? `It’s managed in Billing on the ${appName} web app.` : 'Ask your administrator to renew it.';
  return { title: `${name} is locked`, message: `${state} ${next}` };
}

function noticeText(name: string, appName: string, denial: AccessDenial, maintainer: boolean): { title: string; message: string } {
  switch (denial.reason) {
    case 'license': {
      const licence = LICENSE_LABELS[denial.needs];
      const from = denial.needs === 'enterprise' ? licence : `${licence} or ${LICENSE_LABELS.enterprise}`;
      return {
        title: `${name} isn’t in your licence`,
        message: `It comes with ${from}. Ask your administrator to change your licences.`,
      };
    }
    case 'subscription':
      return subscriptionText(name, appName, denial.expired, maintainer);
    case 'role':
      return { title: `${name} isn’t available`, message: 'Your account can’t open this.' };
  }
}

/** Why something is locked, in place of what it would have shown. */
export function AccessNotice({ name, denial }: { name: string; denial: AccessDenial }) {
  const { appName } = useBranding();
  const { title, message } = noticeText(name, appName, denial, isMaintainer(useAccessUser()));
  return (
    <View className="flex-row gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="pt-0.5">
        <Icon icon={ICONS.locked} size={16} tone="muted" />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-[15px] font-medium text-content">{title}</Text>
        <Text className="text-sm leading-5 text-content-muted">{message}</Text>
      </View>
    </View>
  );
}
