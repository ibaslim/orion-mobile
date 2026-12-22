/**
 * The curtain: a plain background (with the logo at launch only), over everything, while one whole area of the app is
 * swapped for another (launch, sign-in, sign-out). Building a new area keeps the phone too busy to
 * animate, so it happens under a still picture, and the curtain lifts once the new screen is there.
 * Drawn by `components/navigation/curtain.tsx`.
 */
import { Keyboard } from 'react-native';

export type CurtainState = {
  phase: 'up' | 'lifting' | 'gone';
  /** `splash`: a copy of the phone's launch screen, up from the start. `page`: the theme's background. */
  look: 'splash' | 'page';
};

/** Lifts by itself after this long, so a screen that never reports in can't leave the app covered. */
const MAX_UP_MS = 4000;
/** The most to wait for the curtain to close, e.g. if the app goes to the background meanwhile. */
const MAX_CLOSE_MS = 500;

let state: CurtainState = { phase: 'up', look: 'splash' };
let onCovered: (() => void) | null = null;
let failsafe: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setState(next: CurtainState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export const getCurtain = () => state;

export function subscribeCurtain(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Starts the time limit: call once something under the curtain is due to report in. */
export function limitCurtain() {
  if (failsafe) clearTimeout(failsafe);
  failsafe = setTimeout(lowerCurtain, MAX_UP_MS);
}

/** Covers the screen; resolves once nothing under it can be seen. */
export function raiseCurtain(): Promise<void> {
  Keyboard.dismiss();
  setState({ phase: 'up', look: 'page' });
  limitCurtain();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, MAX_CLOSE_MS);
    onCovered = () => {
      clearTimeout(timer);
      resolve();
    };
  });
}

/** Uncovers the screen. Does nothing when the curtain isn't up. */
export function lowerCurtain() {
  if (failsafe) clearTimeout(failsafe);
  failsafe = null;
  if (state.phase === 'up') setState({ ...state, phase: 'lifting' });
}

/** From the drawn curtain: it has finished closing, or lifting. */
export function curtainSettled(phase: 'up' | 'lifting') {
  if (phase !== state.phase) return;
  if (phase === 'up') {
    onCovered?.();
    onCovered = null;
  } else {
    setState({ ...state, phase: 'gone' });
  }
}
