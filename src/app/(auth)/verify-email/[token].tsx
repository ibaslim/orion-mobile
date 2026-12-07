import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { FormPasswordField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { useApiForm } from '@/hooks/use-api-form';
import { verifyEmailSchema } from '@/schemas/auth';
import { verifyEmail } from '@/services/auth';

/** Opened from the verification link in the email. The token comes from the URL. */
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();

  const form = useApiForm({
    schema: verifyEmailSchema,
    defaultValues: { password: '' },
  });

  const handleVerify = form.submit(async ({ password }) => {
    await verifyEmail(token, password);
    router.replace({ pathname: '/login', params: { notice: 'email-verified' } });
  });

  if (!token) return <Redirect href="/login" />;

  return (
    <AuthScreen
      title="Verify your email"
      description="Enter the password you chose at sign-up to activate your account."
      onBack={goBackOrToLogin}>

      <FormPasswordField
        control={form.control}
        name="password"
        label="Password"
        placeholder="The password you chose at sign-up"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleVerify}
      />

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Verify email'}
        onPress={handleVerify}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />
    </AuthScreen>
  );
}
