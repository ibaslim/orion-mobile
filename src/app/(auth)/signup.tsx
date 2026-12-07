import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { FormPasswordField, FormTextField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { ICONS } from '@/constants/icons';
import { useApiForm } from '@/hooks/use-api-form';
import { useCooldown } from '@/hooks/use-cooldown';
import { signupSchema } from '@/schemas/auth';
import { resendVerificationEmail, signup } from '@/services/auth';
import { getErrorMessage } from '@/services/api';
import { toast } from '@/services/toast';

const RESEND_SECONDS = 60;

/** What the account needs to request a new verification email. Lives only while this screen is open. */
type SentAccount = { email: string; username: string; password: string };

export default function SignupScreen() {
  const [sent, setSent] = useState<SentAccount | null>(null);
  const cooldown = useCooldown();

  const form = useApiForm({
    schema: signupSchema,
    defaultValues: { username: '', email: '', password: '' },
  });

  const handleSignup = form.submit(async (values) => {
    const response = await signup(values);
    setSent({ email: response.email, username: values.username, password: values.password });
  });

  const handleResend = async () => {
    if (!sent) return;
    try {
      await resendVerificationEmail({ username: sent.username, password: sent.password });
      toast.success('A new verification email is on its way');
    } catch (error) {
      toast.failure(getErrorMessage(error));
    }
    // Start the limit either way: the server rate-limits every attempt.
    cooldown.start(RESEND_SECONDS);
  };

  if (sent) {
    return (
      <AuthScreen
        title="Check your email"
        description={`We sent a verification link to ${sent.email}. Open it to activate your account.`}>
        <View className="gap-2">
          <Button
            label={cooldown.active ? `Resend in ${cooldown.remaining}s` : 'Resend email'}
            variant="secondary"
            onPress={() => void handleResend()}
            disabled={cooldown.active}
          />
          <Button label="Back to sign in" variant="link" onPress={() => router.replace('/login')} />
        </View>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Create an account"
      description="Use your company email. Accounts are checked before they can sign in.">

      <View className="gap-4">
        <FormTextField
          control={form.control}
          name="username"
          label="Username"
          placeholder="e.g. jane_doe"
          hint="Start with a letter, then use letters, numbers, _ or -."
          icon={ICONS.user}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
        />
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
          returnKeyType="next"
        />
        <FormPasswordField
          control={form.control}
          name="password"
          label="Password"
          placeholder="Create a password"
          hint="At least 8 characters, with upper and lower case, a number and a symbol."
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSignup}
        />
      </View>

      <View className="gap-1">
        <Button
          label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Create account'}
          onPress={handleSignup}
          loading={form.isSubmitting}
          disabled={form.rateLimited}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Already have an account? Sign in"
          onPress={() => router.replace('/login')}
          className="min-h-12 items-center justify-center active:opacity-60">
          <Text className="text-base text-content-muted">
            Already have an account? <Text className="font-semibold text-sky-700 dark:text-sky-400">Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
