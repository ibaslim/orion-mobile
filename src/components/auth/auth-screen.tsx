import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/logo-mark';
import { FormScrollView } from '@/components/ui/form-scroll-view';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { COPYRIGHT_LINE, LEGAL_ROUTES } from '@/content/legal';

export type AuthScreenProps = {
  title: string;
  description?: string;
  /** Position in a multi-step flow, e.g. "Step 2 of 2". */
  step?: string;
  /** Shows a back button. Without it the header keeps its height so titles stay in place. */
  onBack?: () => void;
  children: ReactNode;
};

/**
 * Shared frame for every auth screen: the mark, a title with an optional step, then the screen's
 * content. The content is scrollable and stays above the keyboard.
 */
export function AuthScreen({ title, description, step, onBack, children }: AuthScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    // The background is drawn by the auth layout, so this frame stays transparent.
    <View className="flex-1">
      <FormScrollView
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }}>
        <View className="flex-1 px-6">
          <View className="h-11 justify-center">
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

          <View className="gap-6 pt-4">
            <View className="gap-3">
              <LogoMark size={44} />
              {step ? <Text className="text-xs font-medium tabular-nums text-content-muted">{step}</Text> : null}
              <Text accessibilityRole="header" className="text-2xl font-semibold text-content">
                {title}
              </Text>
              {description ? <Text className="text-[15px] leading-6 text-content-muted">{description}</Text> : null}
            </View>

            <View className="gap-5">{children}</View>
          </View>

          <View className="mt-auto items-center gap-2 pt-10">
            <View className="flex-row items-center gap-3">
              <Text
                accessibilityRole="link"
                onPress={() => router.push(LEGAL_ROUTES.terms)}
                className="text-xs font-medium text-content-muted">
                Terms of Service
              </Text>
              <Text className="text-xs text-content-muted">·</Text>
              <Text
                accessibilityRole="link"
                onPress={() => router.push(LEGAL_ROUTES.privacy)}
                className="text-xs font-medium text-content-muted">
                Privacy Policy
              </Text>
            </View>
            <Text className="text-center text-xs text-content-muted">{COPYRIGHT_LINE}</Text>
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
