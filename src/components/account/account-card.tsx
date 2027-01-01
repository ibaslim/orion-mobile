import type { ReactNode } from 'react';
import { Image, View } from 'react-native';

import { SettingsCard, SettingsDivider } from '@/components/account/settings-section';
import { Text } from '@/components/ui/text';
import type { LicenseName, Session, UserRole } from '@/types/auth';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  member: 'Member',
  analyst: 'Analyst',
  demo: 'Demo',
  crawler: 'Service account',
};

export const LICENSE_LABELS: Record<LicenseName, string> = {
  free: 'Free',
  feeder: 'Feeder',
  osint_basic: 'OSINT Basic',
  osint_advanced: 'OSINT Advanced',
  social_mapper: 'Social Mapper',
  pentester: 'Pentester',
  maintainer: 'Maintainer',
  enterprise: 'Enterprise',
};

/** Rounded-square avatar. Shows the picture when there is one, otherwise the username's first letter. */
function Avatar({ name, uri }: { name: string; uri?: string | null }) {
  return (
    <View className="size-14 items-center justify-center overflow-hidden rounded-2xl bg-primary/10">
      {uri ? (
        <Image source={{ uri }} accessibilityIgnoresInvertColors className="size-full" />
      ) : (
        <Text className="text-2xl font-bold text-primary">{name.charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

type AccountCardProps = {
  session: Session;
  /** Profile picture URL. Not sent by the server yet, so the initial shows instead. */
  avatarUri?: string | null;
  /** Drawn at the bottom of the card, below a divider (the delete screen's "Will be deleted"). */
  children?: ReactNode;
};

/**
 * The signed-in account, as in the Profile tab's Figma design: one card with the avatar, username, role
 * and status, then the tenant (left out until its name is known) and the licences.
 */
export function AccountCard({ session, avatarUri, children }: AccountCardProps) {
  const statusLabel = session.status.charAt(0).toUpperCase() + session.status.slice(1);
  const active = session.status.toLowerCase() === 'active';

  return (
    <SettingsCard className="pb-1 pt-4">
      <View className="flex-row items-center gap-3.5 pb-3.5">
        <Avatar name={session.username} uri={avatarUri} />
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" numberOfLines={1} className="text-xl font-bold leading-[26px] text-content">
            {session.username}
          </Text>
          <View className="flex-row items-center gap-[7px]">
            <View className={`size-[7px] rounded-full ${active ? 'bg-rise' : 'bg-content-muted'}`} />
            <Text className="text-[13px] font-medium leading-[18px] text-content-muted">
              {[ROLE_LABELS[session.role], statusLabel].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
      </View>

      {session.tenantName ? (
        <>
          <SettingsDivider />
          <View className="min-h-[46px] flex-row items-center justify-between gap-4 py-2">
            <Text className="text-sm font-medium text-content-muted">Tenant</Text>
            <Text numberOfLines={2} className="shrink text-right text-sm font-semibold text-content">
              {session.tenantName}
            </Text>
          </View>
        </>
      ) : null}

      <SettingsDivider />

      {/* Label on the left, pills on the right; several licences wrap, right-aligned. */}
      <View className="flex-row items-start justify-between gap-4 py-2.5">
        <Text className="text-sm font-medium leading-[26px] text-content-muted">Licenses</Text>
        {session.licenses.length > 0 ? (
          <View className="flex-1 flex-row flex-wrap justify-end gap-2">
            {session.licenses.map((license) => (
              <View key={license} className="h-[26px] justify-center rounded-lg bg-surface-muted px-2.5">
                <Text className="text-[13px] font-medium text-content">{LICENSE_LABELS[license]}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-sm font-medium leading-[26px] text-content-muted">None</Text>
        )}
      </View>

      {children ? (
        <>
          <SettingsDivider />
          <View className="py-3">{children}</View>
        </>
      ) : null}
    </SettingsCard>
  );
}
