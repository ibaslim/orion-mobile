import type { ReactNode } from 'react';
import { Image, View } from 'react-native';

import { SettingsCard } from '@/components/account/settings-section';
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
  osint_basic: 'OSINT basic',
  osint_advanced: 'OSINT advanced',
  social_mapper: 'Social mapper',
  pentester: 'Pentester',
  maintainer: 'Maintainer',
  enterprise: 'Enterprise',
};

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Rounded-square avatar. Shows the picture when there is one, otherwise the username's first letter. */
function Avatar({ name, uri }: { name: string; uri?: string | null }) {
  return (
    <View className="size-14 items-center justify-center overflow-hidden rounded-[17px] bg-surface-muted">
      {uri ? (
        <Image source={{ uri }} accessibilityIgnoresInvertColors className="size-full" />
      ) : (
        <Text className="text-[26px] font-bold text-success">{name.charAt(0).toUpperCase()}</Text>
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
 * The signed-in account, as in the Figma design (`figma_designs/Settings viewport.svg`): one card with
 * the avatar, username, role and status, then the verified date and the licences.
 */
export function AccountCard({ session, avatarUri, children }: AccountCardProps) {
  const statusLabel = session.status.charAt(0).toUpperCase() + session.status.slice(1);
  const verified = formatDate(session.verifiedAt);

  return (
    <SettingsCard className="rounded-[22px] py-4">
      <View className="flex-row items-center gap-3.5">
        <Avatar name={session.username} uri={avatarUri} />
        <View className="flex-1 gap-0.5">
          <Text accessibilityRole="header" numberOfLines={1} className="text-[22px] font-bold text-content">
            {session.username}
          </Text>
          <Text className="text-sm text-content-muted">
            {[ROLE_LABELS[session.role], statusLabel].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <View className="mt-3.5 h-px bg-border" />

      <View className="flex-row items-center justify-between gap-4 pt-3">
        <Text className="text-sm text-content-muted">Verified</Text>
        <Text className={`text-base ${verified ? 'font-semibold text-content' : 'text-content-muted'}`}>
          {verified ?? 'Not verified'}
        </Text>
      </View>

      {/* Label on the left, pills on the right as the Verified row; several licences wrap, right-aligned. */}
      <View className="flex-row items-start justify-between gap-4 pt-3">
        <Text className="text-sm leading-[26px] text-content-muted">Licenses</Text>
        {session.licenses.length > 0 ? (
          <View className="flex-1 flex-row flex-wrap justify-end gap-2">
            {session.licenses.map((license) => (
              <View key={license} className="h-[26px] justify-center rounded-[7px] bg-surface-muted px-2.5">
                <Text className="text-sm text-content">{LICENSE_LABELS[license]}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-sm leading-[26px] text-content-muted">None</Text>
        )}
      </View>

      {children ? (
        <>
          <View className="mt-3.5 h-px bg-border" />
          <View className="pt-3">{children}</View>
        </>
      ) : null}
    </SettingsCard>
  );
}
