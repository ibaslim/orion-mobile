import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { TwoFactorLock } from '@/components/account/two-factor-lock';
import { FormPasswordField } from '@/components/form/form-fields';
import { FormOtpField } from '@/components/form/form-otp-field';
import { SubScreen } from '@/components/navigation/sub-screen';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { TWO_FACTOR_ROLES } from '@/constants/roles';
import { useApiForm } from '@/hooks/use-api-form';
import { useSession } from '@/hooks/use-session';
import { currentPasswordSchema, twoFactorSchema } from '@/schemas/auth';
import {
  confirmTwoFactorSetup,
  disableTwoFactor,
  isTwoFactorSetupExpired,
  startTwoFactorSetup,
} from '@/services/account';
import { toast } from '@/services/toast';
import type { TwoFactorSetup } from '@/types/auth';

const TITLE = 'Two-factor authentication';

/** Shows the base32 secret in groups of four, which is easier to type into an authenticator. */
function groupSecret(secret: string): string {
  return secret.replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
}

/** A numbered step, like a line in a runbook: the number in muted mono, then what to do. */
function StepHeading({ step, title }: { step: string; title: string }) {
  return (
    <View className="flex-row items-baseline gap-3">
      <Text className="font-mono text-sm text-content-muted">{step}</Text>
      <Text accessibilityRole="header" className="flex-1 text-base font-medium text-content">
        {title}
      </Text>
    </View>
  );
}

/** Whether sign-in asks for a code: the padlock shuts when 2FA is on, with the status under it. */
function Status({ enabled }: { enabled: boolean }) {
  return (
    <View className="items-center gap-4 pt-4">
      <TwoFactorLock enabled={enabled} />
      <View accessible className="items-center gap-1">
        <Text className="text-lg font-medium text-content">{enabled ? 'Enabled' : 'Not enabled'}</Text>
        <Text className="text-center text-sm text-content-muted">
          {enabled ? 'Sign-in asks for a code from your authenticator app' : 'Sign-in asks only for your password'}
        </Text>
      </View>
    </View>
  );
}

/**
 * The secret as one enrolment card: the QR code on a white plate (scanners need dark on light, in
 * either theme), the account it belongs to, and the key for typing in by hand.
 */
function EnrolmentCard({ setup, account, onCopy }: { setup: TwoFactorSetup; account: string; onCopy: () => void }) {
  return (
    <View className="items-center gap-4 rounded-2xl border border-border bg-surface p-5">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="QR code for your authenticator app"
        className="rounded-sm bg-white p-3">
        <QRCode value={setup.provisioningUri} size={184} color="#020617" backgroundColor="#FFFFFF" quietZone={0} />
      </View>
      <Text className="text-sm text-content-muted">Orion · {account}</Text>

      <View className="h-px self-stretch bg-border" />

      <View className="flex-row items-center gap-2 self-stretch">
        <View className="flex-1 gap-1">
          <Text className="text-sm text-content-muted">Setup key</Text>
          <Text selectable className="font-mono text-base tracking-wider text-content">
            {groupSecret(setup.secret)}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy setup key"
          hitSlop={6}
          onPress={onCopy}
          className="size-10 items-center justify-center rounded-full active:bg-surface-muted">
          <Icon icon={ICONS.copy} size={18} tone="muted" />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Turns two-factor authentication on or off (spec §3.10). Turning it on takes two steps: the current
 * password returns a secret, shown as a QR code, an authenticator link and a key to type in; then a
 * code from the authenticator app confirms it. Turning it off takes the current password.
 */
export default function TwoFactorScreen() {
  const session = useSession();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [confirmingTurnOff, setConfirmingTurnOff] = useState(false);

  const passwordForm = useApiForm({
    schema: currentPasswordSchema,
    defaultValues: { currentPassword: '' },
    serverFields: { current_password: 'currentPassword' },
  });
  const codeForm = useApiForm({
    schema: twoFactorSchema,
    defaultValues: { code: '' },
    serverFields: { twofa_code: 'code' },
  });

  if (session.status !== 'signed_in') return null;
  const { role, username } = session.session;
  // Not known (e.g. a session stored before this was tracked) counts as not enabled.
  const enabled = session.session.twoFactorEnabled === true;

  if (!TWO_FACTOR_ROLES.includes(role)) {
    return (
      <SubScreen title={TITLE}>
        <Notice>Two-factor settings can’t be changed on a demo account</Notice>
      </SubScreen>
    );
  }

  const handleTurnOn = passwordForm.submit(async ({ currentPassword }) => {
    const next = await startTwoFactorSetup(currentPassword);
    passwordForm.reset();
    codeForm.reset();
    setSetup(next);
  });

  const handleTurnOff = passwordForm.submit(async ({ currentPassword }) => {
    await disableTwoFactor(currentPassword);
    passwordForm.reset();
    toast.success('Two-factor authentication is off');
  });

  const handleConfirm = codeForm.submit(async ({ code }) => {
    try {
      await confirmTwoFactorSetup(code);
    } catch (error) {
      // The pending setup is gone on the server: start again from the password step.
      if (isTwoFactorSetupExpired(error)) setSetup(null);
      throw error;
    }
    setSetup(null);
    toast.success('Two-factor authentication is on');
  });

  const openAuthenticator = async (uri: string) => {
    try {
      await Linking.openURL(uri);
    } catch {
      toast.warning('No authenticator app found. Scan the code or enter the key instead.');
    }
  };

  // Copies the key without the display spaces, so it pastes straight into an authenticator.
  const copySecret = async (secret: string) => {
    try {
      await Clipboard.setStringAsync(secret.replace(/\s+/g, ''));
      toast.success('Setup key copied');
    } catch {
      toast.failure('Couldn’t copy the key. Select it and copy it instead.');
    }
  };

  // Turning on, after the password: add the secret to an authenticator, then confirm with a code.
  if (setup) {
    return (
      <SubScreen title={TITLE}>
        <View className="gap-3">
          <StepHeading step="01" title="Scan with your authenticator app" />
          <EnrolmentCard setup={setup} account={username} onCopy={() => void copySecret(setup.secret)} />
          <Button
            label="Open authenticator on this phone"
            variant="link"
            onPress={() => void openAuthenticator(setup.provisioningUri)}
          />
        </View>

        <View className="gap-3">
          <StepHeading step="02" title="Enter the 6-digit code it shows" />
          <FormOtpField control={codeForm.control} name="code" length={6} />
        </View>

        <View className="gap-2">
          <Button
            label={codeForm.rateLimited ? `Try again in ${codeForm.retryIn}s` : 'Turn on'}
            onPress={handleConfirm}
            loading={codeForm.isSubmitting}
            disabled={codeForm.rateLimited}
          />
          <Button label="Cancel" variant="link" onPress={() => setSetup(null)} />
        </View>
      </SubScreen>
    );
  }

  // Disabling asks first, once the password field is filled in. A wrong password closes the dialog
  // and shows under the field.
  const askToTurnOff = async () => {
    if (await passwordForm.trigger()) setConfirmingTurnOff(true);
  };

  const blocked = passwordForm.rateLimited;
  const submit = enabled ? () => void askToTurnOff() : handleTurnOn;

  return (
    <SubScreen title={TITLE}>
      <Status enabled={enabled} />

      <FormPasswordField
        control={passwordForm.control}
        name="currentPassword"
        label="Current password"
        placeholder="••••••••"
        hint={enabled ? 'Needed to disable 2FA' : 'Needed to enable 2FA'}
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <Button
        label={blocked ? `Try again in ${passwordForm.retryIn}s` : enabled ? 'Disable 2FA' : 'Enable 2FA'}
        variant={enabled ? 'danger' : 'primary'}
        onPress={submit}
        loading={passwordForm.isSubmitting}
        disabled={blocked}
      />

      <ConfirmDialog
        visible={confirmingTurnOff}
        onClose={() => setConfirmingTurnOff(false)}
        tone="danger"
        title="Disable 2FA?"
        message="Sign-in will ask only for your password. You can enable 2FA again at any time."
        confirmLabel="Disable 2FA"
        onConfirm={handleTurnOff}
      />
    </SubScreen>
  );
}
