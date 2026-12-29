import { Easing, FadeInUp, ReduceMotion } from 'react-native-reanimated';

/**
 * The app's motion. Things arriving slow down into place; things leaving are a little quicker, so
 * nothing keeps the user waiting. Animate only transform and opacity (see CLAUDE.md).
 */
export const EASE_OUT = Easing.out(Easing.cubic);
/** For a panel crossing much of the screen: quick off the mark with a long, soft landing. */
export const EASE_PANEL = Easing.bezier(0.32, 0.72, 0, 1);
/** For that panel leaving: it sets off gently. Starting at full speed, it was gone before it was seen to move. */
export const EASE_PANEL_OUT = Easing.bezier(0.4, 0, 0.2, 1);

/** A press, a switch, a chevron. */
export const QUICK_MS = 160;
/** Content fading in where a placeholder was. */
export const APPEAR_MS = 220;
/** Between one card and the next when a list first shows. */
export const STAGGER_MS = 35;

/**
 * A panel opening under the control that opened it (a calendar, a field list): the web's dropdown
 * timing (`ai-chat-dropdown-above-in` in src/global.css), 160 ms, fading in as it settles 6 px down
 * into place. Off with reduced motion.
 */
export const DROPDOWN_IN = FadeInUp.duration(160)
  .easing(Easing.bezier(0.16, 1, 0.3, 1))
  .withInitialValues({ opacity: 0, transform: [{ translateY: -6 }] })
  .reduceMotion(ReduceMotion.System);
