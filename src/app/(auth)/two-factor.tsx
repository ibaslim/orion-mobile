import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { FormOtpField } from '@/components/form/form-otp-field';
import { Button } from '@/components/ui/button';
import { useApiForm } from '@/hooks/use-api-form';
import {
  clearPendingTwoFactor,
  getPendingTwoFactor,
  setPendingResetToken,
} from '@/lib/pending-auth';
import { twoFactorSchema } from '@/schemas/auth';
import { AuthError, verifyTwoFactor } from '@/services/auth';

export default function TwoFactorScreen() {
  // Read once: the challenge belongs to this visit, and clearing it must not re-render into a redirect.
  const [challenge] = useState(getPendingTwoFactor);

  const form = useApiForm({
    schema: twoFactorSchema,
    defaultValues: { code: '' },
  });

  const handleVerify = form.submit(async ({ code }) => {
    if (!challenge) return;
    let result;
    try {
      result = await verifyTwoFactor(challenge, code);
    } catch (error) {
      // A rejected code turns the digit boxes red. The challenge stays, so the user can retry.
      if (error instanceof AuthError) form.setError('code', { type: 'server', message: error.message });
      throw error;
    }
    clearPendingTwoFactor();
    // Signed in: the root layout's guard opens Home.
    if (result.status === 'authenticated') return;
    if (result.status === 'password_reset_required') {
      setPendingResetToken(result.resetToken);
      router.replace('/update-password');
    } else {
      router.replace('/login');
    }
  });

  if (!challenge) return <Redirect href="/login" />;

  const leave = () => {
    clearPendingTwoFactor();
    goBackOrToLogin();
  };

  return (
    <AuthScreen
      title="Two-Factor Verification"
      description="Enter the 6-digit code from your authenticator app."
      step="Step 2 of 2"
      onBack={leave}>

      <FormOtpField control={form.control} name="code" length={6} />

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Verify'}
        onPress={handleVerify}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />
    </AuthScreen>
  );
}
