import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { FormPasswordField, FormTextField } from '@/components/form/form-fields';
import { Button } from '@/components/ui/button';
import { ICONS } from '@/constants/icons';
import { useApiForm } from '@/hooks/use-api-form';
import { setPendingResetToken, setPendingTwoFactor } from '@/lib/pending-auth';
import { credentialsSchema } from '@/schemas/auth';
import { login } from '@/services/auth';
import { toast } from '@/services/toast';

/** Messages carried over from the screen that finished a flow, e.g. `/login?notice=password-updated`. */
const NOTICES: Record<string, string> = {
  'password-updated': 'Password updated. Sign in with your new password.',
  'email-verified': 'Email verified. Sign in to continue.',
  'recovery-submitted': 'Recovery submitted. Check your email for the next steps.',
};

export default function LoginScreen() {
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const noticeText = notice ? NOTICES[notice] : undefined;

  // Shown once each time the screen arrives with a notice.
  useEffect(() => {
    if (noticeText) toast.success(noticeText);
  }, [noticeText]);

  const form = useApiForm({
    schema: credentialsSchema,
    defaultValues: { username: '', password: '' },
  });

  const handleSignIn = form.submit(async (values) => {
    const result = await login(values);

    if (result.status === 'authenticated') {
      router.replace('/');
    } else if (result.status === 'two_factor_required') {
      setPendingTwoFactor(result.challenge);
      router.push('/two-factor');
    } else {
      setPendingResetToken(result.resetToken);
      router.push('/update-password');
    }
  });

  return (
    <AuthScreen title="Sign in" description="Use your Orion Intelligence account">

      <View className="gap-4">
        <FormTextField
          control={form.control}
          name="username"
          label="Email or username"
          placeholder="name@company.com"
          icon={ICONS.user}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
        />
        <FormPasswordField
          control={form.control}
          name="password"
          label="Password"
          placeholder="Enter your password"
          returnKeyType="go"
          onSubmitEditing={handleSignIn}
        />
        <View className="-mt-2 flex-row justify-end">
          <Button label="Forgot password?" variant="link" onPress={() => router.push('/forgot-password')} />
        </View>
      </View>

      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Sign in'}
        onPress={handleSignIn}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New to Orion? Create an account"
        onPress={() => router.push('/signup')}
        className="min-h-12 items-center justify-center active:opacity-60">
        <Text className="text-[15px] text-content-muted">
          New to Orion? <Text className="font-semibold text-sky-700 dark:text-sky-400">Create an account</Text>
        </Text>
      </Pressable>
    </AuthScreen>
  );
}
