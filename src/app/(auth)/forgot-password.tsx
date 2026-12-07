import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthScreen, goBackOrToLogin } from '@/components/auth/auth-screen';
import { FormTextField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { ICONS } from '@/constants/icons';
import { useApiForm } from '@/hooks/use-api-form';
import { forgotPasswordSchema } from '@/schemas/auth';
import { forgotPassword } from '@/services/auth';

export default function ForgotPasswordScreen() {
  // The server answers the same way whether or not the address has an account, so the screen does too.
  const [requestedFor, setRequestedFor] = useState<string | null>(null);

  const form = useApiForm({
    schema: forgotPasswordSchema,
    defaultValues: { email: '' },
  });

  const handleSend = form.submit(async ({ email }) => {
    await forgotPassword(email);
    setRequestedFor(email);
  });

  if (requestedFor) {
    return (
      <AuthScreen
        title="Check your email"
        description="If an account matches that address, a reset link is on its way."
        onBack={goBackOrToLogin}>
        <View className="gap-2">
          <Button label="Back to sign in" onPress={() => router.replace('/login')} />
          <Button label="Use a recovery key instead" variant="link" onPress={() => router.replace('/recover-account')} />
        </View>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Forgot password"
      description="Enter your company email and we'll send a link to reset your password."
      onBack={goBackOrToLogin}>

      <FormTextField
        control={form.control}
        name="email"
        label="Company email"
        placeholder="name@company.com"
        icon={ICONS.mail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={handleSend}
      />

      <View className="gap-1">
        <Button
          label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Send reset link'}
          onPress={handleSend}
          loading={form.isSubmitting}
          disabled={form.rateLimited}
        />
        <Button label="Use a recovery key instead" variant="link" onPress={() => router.push('/recover-account')} />
      </View>
    </AuthScreen>
  );
}
