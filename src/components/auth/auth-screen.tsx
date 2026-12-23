import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoWordmark } from '@/components/logo-wordmark';
import { FormScrollView } from '@/components/ui/form-scroll-view';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { COPYRIGHT_LINE, LEGAL_ROUTES } from '@/content/legal';
import { useLowerCurtain } from '@/hooks/use-lower-curtain';

export type AuthScreenProps = {
  title: string;
  /** Text, or something else to stand in its place. */
  description?: ReactNode;
  /** Position in a multi-step flow, e.g. "Step 2 of 2". */
  step?: string;
  /** In the top right corner, level with the title. */
  action?: ReactNode;
  /** Shows a back button. Without it the header keeps its height so titles stay in place. */
  onBack?: () => void;
  children: ReactNode;
};

/**
 * Shared frame for every auth screen: the logo, a title with an optional step, then the screen's
 * content. The content is scrollable and stays above the keyboard.
 */
export function AuthScreen({ title, description, step, action, onBack, children }: AuthScreenProps) {
  const insets = useSafeAreaInsets();
  useLowerCurtain();

  return (
    // The background is drawn by the auth layout, so this frame stays transparent.
    <View className="flex-1">
      <FormScrollView
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <View className="flex-1 px-6">
          {/* The logo is centred on the screen, level with the back button when there is one. */}
          <View className="mt-4 h-11 justify-center">
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <LogoWordmark height={32} />
            </View>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={onBack}
                hitSlop={8}
                className="-ml-2 size-11 items-center justify-center rounded-full active:bg-surface-muted">
                <Icon icon={ICONS.back} size={22} tone="default" />
              </Pressable>
            ) : null}
          </View>

          <View className="gap-8 pt-7">
            <View className="gap-2">
              {step ? <Text className="text-xs font-medium text-content-muted">{step}</Text> : null}
              <View className="flex-row items-center justify-between gap-3">
                <Text accessibilityRole="header" className="shrink text-[28px] font-bold leading-9 text-content">
                  {title}
                </Text>
                {action}
              </View>
              {typeof description === 'string' ? (
                <Text className="text-base font-medium leading-6 text-content-muted">{description}</Text>
              ) : (
                description
              )}
            </View>

            <View className="gap-5">{children}</View>
          </View>

          <View className="mt-auto items-center gap-3 pt-10">
            <View className="flex-row items-center gap-5">
              <Text
                accessibilityRole="link"
                onPress={() => router.push(LEGAL_ROUTES.terms)}
                className="py-1 text-sm font-bold text-sky-700 dark:text-sky-400">
                Terms of Service
              </Text>
              <Text
                accessibilityRole="link"
                onPress={() => router.push(LEGAL_ROUTES.privacy)}
                className="py-1 text-sm font-bold text-sky-700 dark:text-sky-400">
                Privacy Policy
              </Text>
            </View>
            <Text className="text-center text-sm font-medium text-content-muted">{COPYRIGHT_LINE}</Text>
          </View>
        </View>
      </FormScrollView>
    </View>
  );
}

/** Back action for a flow: returns to the previous screen, or to sign in when there is none. */
export function goBackOrToLogin() {
  if (router.canGoBack()) router.back();
  else router.replace('/login');
}
