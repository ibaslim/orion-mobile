import { router } from 'expo-router';
import { View } from 'react-native';

import { FormPasswordField } from '@/components/form/form-fields';
import { SubScreen } from '@/components/navigation/sub-screen';
import { Button } from '@/components/ui/button';
import { useApiForm } from '@/hooks/use-api-form';
import { changePasswordSchema } from '@/schemas/auth';
import { changePassword } from '@/services/account';
import { toast } from '@/services/toast';

/** Changes the password of the signed-in account (POST /api/update/current/user, spec §3.8). */
export default function ChangePasswordScreen() {
  const form = useApiForm({
    schema: changePasswordSchema,
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
    serverFields: { current_password: 'currentPassword' },
  });

  const handleSubmit = form.submit(async ({ currentPassword, password }) => {
    await changePassword(currentPassword, password);
    toast.success('Password changed.');
    router.back();
  });

  return (
    <SubScreen title="Change password">
      <View className="gap-4">
        <FormPasswordField
          control={form.control}
          name="currentPassword"
          label="Current password"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="next"
        />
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
          label="Confirm new password"
          placeholder="Re-enter the new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
        />
      </View>
      <Button
        label={form.rateLimited ? `Try again in ${form.retryIn}s` : 'Change password'}
        onPress={handleSubmit}
        loading={form.isSubmitting}
        disabled={form.rateLimited}
      />
    </SubScreen>
  );
}
