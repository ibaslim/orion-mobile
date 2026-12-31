import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import { useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { EASE_OUT, EASE_PANEL, EASE_PANEL_OUT } from '@/constants/motion';

/** Movement past which a touch is a drag, not a tap. */
const DRAG_SLOP = 8;
/** A drag closes the panel past this share of its size, or faster than this (dp per second). */
const DISMISS_SHARE = 0.35;
const DISMISS_VELOCITY = 500;
/** The least a released panel takes to leave, however hard it is thrown. */
const MIN_CLOSE_MS = 110;

/** Keeps a panel's modal up until its closing animation has ended. */
export function usePresence(visible: boolean) {
  const [present, setPresent] = useState(visible);
  if (visible && !present) setPresent(true);
  return [present, () => setPresent(false)] as const;
}

/** Android's back closes an open panel that isn't a `Modal` (which has its own `onRequestClose`). */
export function usePanelBack(visible: boolean, onClose: () => void) {
  // Kept in a ref: a new handler on each render would lose its place at the front of Android's queue.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!visible) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => back.remove();
  }, [visible]);
}

type PanelMotionOptions = {
  visible: boolean;
  /** Called once the closing animation has ended: take the panel down here. */
  onClosed: () => void;
  openMs: number;
  closeMs: number;
};

/**
 * Opening and closing of a panel over the screen (sheet, drawer, dialog). `away` is 1 while it is
 * closed and 0 while it is open. Use it in a component that mounts with the panel, and pass `measure`
 * the panel's size from `onLayout`: opening waits for it, so building the content never eats the
 * start of the animation and the panel never jumps when its real height arrives.
 */
export function usePanelMotion({ visible, onClosed, openMs, closeMs }: PanelMotionOptions) {
  const reduceMotion = useReducedMotion();
  const [measured, setMeasured] = useState(false);
  const away = useSharedValue(1);
  const size = useSharedValue(0);
  /** A drag has already started the closing animation. */
  const thrownRef = useRef(false);
  /** A panel built ahead of its first opening has nothing to close. */
  const openedRef = useRef(false);

  // Kept in a ref: a new handler on each render must not start the closing animation again.
  const closedRef = useRef(onClosed);
  useEffect(() => {
    closedRef.current = onClosed;
  });

  useEffect(() => {
    if (visible) {
      openedRef.current = true;
      if (!measured) return;
      thrownRef.current = false;
      away.set(withTiming(0, { duration: reduceMotion ? 0 : openMs, easing: EASE_PANEL }));
      return;
    }
    if (!openedRef.current || thrownRef.current) return;
    const finish = () => closedRef.current();
    away.set(
      withTiming(1, { duration: reduceMotion ? 0 : closeMs, easing: EASE_PANEL_OUT }, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
  }, [away, closeMs, measured, openMs, reduceMotion, visible]);

  const measure = (value: number) => {
    size.set(value);
    if (!measured) setMeasured(true);
  };

  return { away, size, measure, closedRef, thrownRef, closeMs };
}

type PanelDragOptions = {
  motion: {
    away: SharedValue<number>;
    size: SharedValue<number>;
    closedRef: { current: () => void };
    thrownRef: { current: boolean };
    closeMs: number;
  };
  /** The way the panel leaves. */
  direction: 'down' | 'left' | 'right';
  onClose: () => void;
};

/**
 * Drags a panel towards its edge, on the UI thread, so it stays under the finger whatever the app is
 * doing. Let go, it carries on at the finger's speed or settles back open.
 */
export function usePanelDrag({ motion, direction, onClose }: PanelDragOptions) {
  const { away, size, closedRef, thrownRef, closeMs } = motion;
  const down = direction === 'down';
  /** Which way along its axis the panel leaves. */
  const sign = direction === 'left' ? -1 : 1;
  const origin = useSharedValue(0);

  const dismiss = () => {
    thrownRef.current = true;
    onClose();
  };
  const finish = () => closedRef.current();

  return usePanGesture({
    // Written out key by key: the worklets plugin refuses a spread here.
    activeOffsetY: down ? DRAG_SLOP : undefined,
    failOffsetX: down ? [-24, 24] : undefined,
    activeOffsetX: down ? undefined : sign * DRAG_SLOP,
    failOffsetY: down ? undefined : [-12, 12],
    onActivate: (event) => {
      'worklet';
      // From where the panel is, less the slop already travelled, so it doesn't jump to the finger.
      const travelled = down ? event.translationY : sign * event.translationX;
      origin.set(away.get() - travelled / Math.max(size.get(), 1));
    },
    onUpdate: (event) => {
      'worklet';
      const travelled = down ? event.translationY : sign * event.translationX;
      away.set(Math.min(Math.max(origin.get() + travelled / Math.max(size.get(), 1), 0), 1));
    },
    onDeactivate: (event) => {
      'worklet';
      const speed = down ? event.velocityY : sign * event.velocityX;
      const leaves = !event.canceled && (speed > DISMISS_VELOCITY || (away.get() > DISMISS_SHARE && speed > -DISMISS_VELOCITY));
      if (!leaves) {
        away.set(withTiming(0, { duration: closeMs, easing: EASE_OUT }));
        return;
      }
      // An ease-out cubic starts at three times its average speed: this length starts it at the finger's.
      const left = (1 - away.get()) * size.get();
      const duration = speed > 0 ? Math.min(Math.max((3000 * left) / speed, MIN_CLOSE_MS), closeMs) : closeMs;
      scheduleOnRN(dismiss);
      away.set(
        withTiming(1, { duration, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(finish);
        }),
      );
    },
  });
}
