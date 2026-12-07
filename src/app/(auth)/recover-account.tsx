import { router } from 'expo-router';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { FormTextField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { ICONS } from '@/constants/icons';
import { useApiForm } from '@/hooks/use-api-form';
import { recoverAccountSchema } from '@/schemas/auth';
import { recoverAccount } from '@/services/auth';

/** Account recovery with the recovery key from the user's setup. Resets 2FA and password (spec §3.7). */
export default function RecoverAccountScreen() {
  const form = useApiForm({
    schema: recoverAccountSchema,
    defaultValues: { recoveryKey: '' },
  });

  const handleRecover = form.submit(async ({ recoveryKey }) => {
    await recoverAccount(recoveryKey);
    router.replace({ pathname: '/login', params: { notice: 'recovery-submitted' } });
  });

  return (
    <AuthScreen
      title="Recover your account"
      description="Enter the recovery key you saved when you set up two-factor authentication."
      onBack={goBackOrToLogin}>

      <FormTextField
        control={form.control}
        name="recoveryKey"
        label="Recovery key"
        placeholder="Paste or type your recovery key"
        icon={ICONS.key}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={handleRecover}
      />

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Recover account'}
        onPress={handleRecover}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />
    </AuthScreen>
  );
}
