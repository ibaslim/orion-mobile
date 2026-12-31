import { useEffect, useRef } from 'react';
import { Keyboard } from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * How far the keyboard reaches up into a panel, frame by frame. Over the phone's own buttons it only covers the
 * room left for them. Closed, a panel kept built ignores the keyboard, which is then the screen's.
 * One already up when the panel opens belongs to the screen's field and is on its way out: following it, a
 * sheet appeared high up and squashed, then dropped. So it only counts once it has gone, or rises again.
 */
export function usePanelKeyboard(away: SharedValue<number>) {
  const insets = useSafeAreaInsets();
  // 0, down to minus the keyboard's height.
  const { height: keyboard } = useReanimatedKeyboardAnimation();
  const lowest = useSharedValue(0);
  const followed = useSharedValue(false);
  return useDerivedValue(() => {
    const up = -keyboard.get();
    if (away.get() === 1) {
      lowest.set(up);
      followed.set(false);
      return 0;
    }
    if (up < lowest.get()) lowest.set(up);
    if (lowest.get() <= 0 || up > lowest.get() + 1) followed.set(true);
    return followed.get() ? Math.max(up - insets.bottom, 0) : 0;
  });
}

/**
 * A text field typed in earlier would take focus back when a panel closes, and the scroll view would scroll to
 * it. Drops its focus as the panel opens (only then, so a search box can be used), and that of the panel's own
 * fields as it closes. Not when it is built ahead: the user may be typing.
 */
export function useDropFocus(visible: boolean) {
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible || wasVisible.current) Keyboard.dismiss();
    wasVisible.current = visible;
  }, [visible]);
}
