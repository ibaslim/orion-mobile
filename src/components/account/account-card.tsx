import type { ReactNode } from 'react';
import { Image, Text, View } from 'react-native';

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
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Round avatar. Shows the picture when there is one, otherwise the username's first letter. */
function Avatar({ name, uri }: { name: string; uri?: string | null }) {
  return (
    <View className="size-20 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-surface-muted">
      {uri ? (
        <Image source={{ uri }} accessibilityIgnoresInvertColors className="size-full" />
      ) : (
        <Text className="text-3xl font-semibold text-content-muted">{name.charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

/** One detail line: a muted label on the left, its value on the right. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-start justify-between gap-4 py-3">
      <Text className="text-sm text-content-muted">{label}</Text>
      {children}
    </View>
  );
}

type AccountCardProps = {
  session: Session;
  /** Profile picture URL. Not sent by the server yet, so the initial shows instead. */
  avatarUri?: string | null;
  /** Tenant or office location. Not in the session yet, so it shows "No location set" until given. */
  location?: string | null;
};

/** Profile card for the signed-in account: avatar, username, role, status and details. */
export function AccountCard({ session, avatarUri, location }: AccountCardProps) {
  const isActive = session.status.toLowerCase() === 'active';
  const statusLabel = session.status.charAt(0).toUpperCase() + session.status.slice(1);
  const verified = formatDate(session.verifiedAt);
  const licences = session.licenses.map((license) => LICENSE_LABELS[license]).join(', ');

  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-surface">
      {/* Cover band the avatar overlaps. */}
      <View className="h-20 bg-surface-muted" />

      <View className="px-5 pb-5">
        <View className="-mt-10 flex-row items-end justify-between">
          <Avatar name={session.username} uri={avatarUri} />
          <View className="flex-row items-center gap-2 pb-1">
            {isActive ? <View className="size-2 rounded-full bg-toast-success" /> : null}
            <Text className="text-sm font-medium text-content">{statusLabel}</Text>
          </View>
        </View>

        <View className="mt-3 gap-1">
          <Text accessibilityRole="header" numberOfLines={1} className="text-xl font-semibold text-content">
            {session.username}
          </Text>
          <Text className="text-sm text-content-muted">{ROLE_LABELS[session.role]}</Text>
        </View>

        <View className="mt-5 border-t border-border">
          <Detail label="Tenant / location">
            <Text className={`text-sm ${location ? 'font-medium text-content' : 'text-content-muted'}`}>
              {location || 'No location set'}
            </Text>
          </Detail>
          <View className="h-px bg-border" />
          <Detail label="Verified">
            <Text className={`text-sm tabular-nums ${verified ? 'font-medium text-content' : 'text-content-muted'}`}>
              {verified ?? 'Not verified'}
            </Text>
          </Detail>
          <View className="h-px bg-border" />
          <Detail label="Licences">
            <Text className="flex-1 text-right text-sm font-medium text-content">{licences || 'None'}</Text>
          </Detail>
        </View>
      </View>
    </View>
  );
}
