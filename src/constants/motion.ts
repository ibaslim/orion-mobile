import { Easing, FadeInUp, ReduceMotion } from 'react-native-reanimated';

/**
 * A panel opening under the control that opened it (a calendar, a field list): the web's dropdown
 * timing (`ai-chat-dropdown-above-in` in src/global.css), 160 ms, fading in as it settles 6 px down
 * into place. Off with reduced motion.
 */
export const DROPDOWN_IN = FadeInUp.duration(160)
  .easing(Easing.bezier(0.16, 1, 0.3, 1))
  .withInitialValues({ opacity: 0, transform: [{ translateY: -6 }] })
  .reduceMotion(ReduceMotion.System);
