import { useState } from 'react';
import { Text, View } from 'react-native';

import { LICENSE_LABELS, ROLE_LABELS } from '@/components/account/account-card';
import { FormPasswordField } from '@/components/form/form-fields';
import { SubScreen } from '@/components/navigation/sub-screen';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { ICONS } from '@/constants/icons';
import { ACCOUNT_DELETION_ROLES } from '@/constants/roles';
import { useApiForm } from '@/hooks/use-api-form';
import { useSession } from '@/hooks/use-session';
import { currentPasswordSchema } from '@/schemas/auth';
import { deleteAccount } from '@/services/account';
import { toast } from '@/services/toast';
import type { Session } from '@/types/auth';

const TITLE = 'Delete account';

/** What deleting does. Only facts the app already states: nothing about data it can't vouch for. */
const CONSEQUENCES = ['Deleted permanently', 'Signed out on this device', 'Can’t be undone'] as const;

/**
 * The account that is about to go, as its identity card: initial, username, role and licences, with
 * the one red mark on the screen saying it will be deleted.
 */
function AccountToDelete({ session }: { session: Session }) {
  const licences = session.licenses.map((license) => LICENSE_LABELS[license]).join(', ');

  return (
    <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
      <View className="flex-row items-center gap-3">
        <View className="size-12 items-center justify-center rounded-full bg-surface-muted">
          <Text className="text-lg font-semibold text-content-muted">{session.username.charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-base font-medium text-content">
            {session.username}
          </Text>
          <Text className="text-sm text-content-muted">{ROLE_LABELS[session.role]}</Text>
        </View>
      </View>

      <View className="h-px bg-border" />

      <View className="flex-row items-center justify-between gap-4">
        <Text numberOfLines={1} className="flex-1 text-sm text-content-muted">
          {licences || 'No licences'}
        </Text>
        <View className="flex-row items-center gap-2">
          <View className="size-2 rounded-full bg-danger" />
          <Text className="text-sm font-medium text-danger">Will be deleted</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Deletes the signed-in account (POST /api/account/delete, spec §3.9). Members and analysts only.
 * The password is checked on the form first, then a dialog asks once more; a wrong password closes
 * the dialog and shows under the field.
 */
export default function DeleteAccountScreen() {
  const session = useSession();
  const [confirming, setConfirming] = useState(false);
  const form = useApiForm({
    schema: currentPasswordSchema,
    defaultValues: { currentPassword: '' },
    serverFields: { current_password: 'currentPassword' },
  });

  if (session.status !== 'signed_in') return null;
  const account = session.session;

  if (!ACCOUNT_DELETION_ROLES.includes(account.role)) {
    return (
      <SubScreen title={TITLE}>
        <Notice>This account can’t be deleted from the app. Contact your administrator.</Notice>
      </SubScreen>
    );
  }

  // Opens the dialog only once the password field is filled in.
  const askToConfirm = async () => {
    if (await form.trigger()) setConfirming(true);
  };

  // Server errors (a wrong password, a 429) are shown by useApiForm: under the field, or as a toast.
  const handleDelete = form.submit(async ({ currentPassword }) => {
    await deleteAccount(currentPassword);
    // The session is cleared, so the root layout now shows the sign-in screens.
    toast.success('Your account has been deleted');
  });

  return (
    <SubScreen title={TITLE}>
      <AccountToDelete session={account} />

      <View className="gap-2 px-1">
        {CONSEQUENCES.map((line) => (
          <View key={line} className="flex-row items-center gap-3">
            <View className="size-1.5 rounded-full bg-content-muted" />
            <Text className="text-base text-content">{line}</Text>
          </View>
        ))}
      </View>

      <FormPasswordField
        control={form.control}
        name="currentPassword"
        label="Current password"
        placeholder="••••••••"
        hint="Needed to confirm"
        returnKeyType="go"
        onSubmitEditing={() => void askToConfirm()}
      />

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Delete account'}
        icon={ICONS.trash}
        variant="danger"
        onPress={() => void askToConfirm()}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />

      <ConfirmDialog
        visible={confirming}
        onClose={() => setConfirming(false)}
        tone="danger"
        title={`Delete ${account.username}?`}
        message="Your account is deleted permanently and you’re signed out. This can’t be undone."
        confirmLabel="Delete account"
        onConfirm={handleDelete}
      />
    </SubScreen>
  );
}
