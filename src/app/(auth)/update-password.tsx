import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { FormPasswordField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { useApiForm } from '@/hooks/use-api-form';
import { clearPendingResetToken, getPendingResetToken } from '@/lib/pending-auth';
import { updatePasswordSchema } from '@/schemas/auth';
import { updatePassword } from '@/services/auth';

/**
 * Sets a new password from one of two places: a reset link from email (`?token=`), or a forced
 * reset at sign-in (the token held in memory). The user signs in again afterwards, since no
 * session is kept for either.
 */
export default function UpdatePasswordScreen() {
  const { token: linkToken } = useLocalSearchParams<{ token?: string }>();
  // Read once, so clearing it after success doesn't redirect before the next screen opens.
  const [pendingToken] = useState(getPendingResetToken);
  const resetToken = linkToken ?? pendingToken;

  const form = useApiForm({
    schema: updatePasswordSchema,
    defaultValues: { password: '', confirmPassword: '' },
  });

  const handleUpdate = form.submit(async ({ password }) => {
    if (!resetToken) return;
    await updatePassword(resetToken, password);
    clearPendingResetToken();
    router.replace({ pathname: '/login', params: { notice: 'password-updated' } });
  });

  if (!resetToken) return <Redirect href="/login" />;

  return (
    <AuthScreen
      title="Set a new password"
      description="At least 8 characters, with upper and lower case, a number and a symbol."
      onBack={goBackOrToLogin}>

      <FormPasswordField
        control={form.control}
        name="password"
        label="New password"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
      />
      <FormPasswordField
        control={form.control}
        name="confirmPassword"
        label="Confirm password"
        placeholder="Re-enter the new password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleUpdate}
      />

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Save password'}
        onPress={handleUpdate}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />
    </AuthScreen>
  );
}
