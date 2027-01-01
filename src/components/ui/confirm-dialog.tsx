import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { Text } from '@/components/ui/text';
import { ToastHost } from '@/components/ui/toast-host';
import { usePanelMotion, usePresence } from '@/hooks/use-panel-motion';

const OPEN_MS = 220;
const CLOSE_MS = 140;

export type ConfirmDialogProps = {
  visible: boolean;
  /** Called on Cancel, a tap outside, or the back gesture, and after the action. Not while the action is running. */
  onClose: () => void;
  title: string;
  message?: string;
  /** What the main button says: the action itself, e.g. "Delete account". */
  confirmLabel: string;
  cancelLabel?: string;
  /** What the left button does, when it is a second choice and not a way out. */
  onCancel?: () => void;
  /** `danger` for deleting or removing, `primary` for everything else. */
  tone?: 'primary' | 'danger';
  /**
   * Runs when the main button is pressed. If it returns a promise, the button shows a spinner and both
   * buttons wait until it settles; the dialog then closes. Handle errors inside, e.g. with a toast or
   * a form field error.
   */
  onConfirm: () => void | Promise<void>;
};

/**
 * A short question over the screen: what is being decided, then one flat bar with Cancel on the left
 * and the action on the right. Use it instead of `Alert.alert` for deleting and similar decisions:
 * it follows the app's theme and works the same on iOS, Android and web.
 *
 * Adapted from the guardgo mobile app's ConfirmDialog.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const [present, takeDown] = usePresence(props.visible);
  // Callers often clear what they were asking about as they close: keep the words until it has faded.
  const { title, message, confirmLabel, cancelLabel, tone } = props;
  const [words, setWords] = useState({ title, message, confirmLabel, cancelLabel, tone });
  if (
    props.visible &&
    (words.title !== title ||
      words.message !== message ||
      words.confirmLabel !== confirmLabel ||
      words.cancelLabel !== cancelLabel ||
      words.tone !== tone)
  ) {
    setWords({ title, message, confirmLabel, cancelLabel, tone });
  }
  if (!present) return null;
  return <Dialog {...props} {...words} onClosed={takeDown} />;
}

function Dialog({
  visible,
  onClose,
  onClosed,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onCancel,
  tone = 'primary',
  onConfirm,
}: ConfirmDialogProps & { onClosed: () => void }) {
  const { away, measure } = usePanelMotion({ visible, onClosed, openMs: OPEN_MS, closeMs: CLOSE_MS });
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get() }));
  const cardStyle = useAnimatedStyle(() => ({ opacity: 1 - away.get(), transform: [{ scale: 1 - away.get() * 0.06 }] }));
  const [busy, setBusy] = useState(false);
  const danger = tone === 'danger';
  const spinner = useCSSVariable(danger ? '--color-danger' : '--color-primary');

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      onClose();
    }
  }

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}>
      <View className="flex-1 items-center justify-center px-6">
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} className="flex-1 bg-overlay" />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          onLayout={(event) => measure(event.nativeEvent.layout.height)}
          style={cardStyle}
          className="w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-surface">
          <View className="gap-2 p-6">
            <Text accessibilityRole="header" className="text-lg font-semibold text-content">
              {title}
            </Text>
            {message ? <Text className="text-base leading-6 text-content-muted">{message}</Text> : null}
          </View>

          {/* One flat bar: the choices share the width, split by a hairline. */}
          <View className="flex-row border-t border-border">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              disabled={busy}
              onPress={onCancel ?? close}
              className="h-12 flex-1 items-center justify-center active:bg-surface-muted">
              <Text className={`text-base font-medium text-content-muted ${busy ? 'opacity-50' : ''}`}>{cancelLabel}</Text>
            </Pressable>

            <View className="w-px bg-border" accessible={false} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityState={{ busy }}
              disabled={busy}
              onPress={() => void confirm()}
              className="h-12 flex-1 items-center justify-center active:bg-surface-muted">
              {busy ? (
                <ActivityIndicator color={typeof spinner === 'string' ? spinner : undefined} />
              ) : (
                <Text
                  className={`text-base font-semibold ${danger ? 'text-danger' : 'text-sky-700 dark:text-sky-400'}`}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </Animated.View>

        {/* A modal covers the app-level toast, so the dialog shows its own. */}
        <ToastHost />
      </View>
    </Modal>
  );
}
