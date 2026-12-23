import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable } from 'uniwind';

import { SPLASH_BACKGROUND, SPLASH_LOGO_SIZE } from '@/constants/brand';
import { EASE_OUT } from '@/constants/motion';
import { curtainSettled, getCurtain, subscribeCurtain } from '@/lib/curtain';

/** Signing in or out: the old screen fades to the plain background, the new one fades in from it. */
const CLOSE_MS = 140;
const LIFT_MS = 240;
/** The launch logo, growing a little as it goes. */
const SPLASH_LIFT_MS = 380;
/** A slow phone shows a spinner after this long, so the plain background never looks stuck. */
const SPINNER_DELAY_MS = 400;
/** The phone's splash goes by now even if the logo here hasn't loaded. */
const SPLASH_MAX_MS = 800;

/** Draws the curtain (`lib/curtain.ts`). Mount it once, over the navigator, from the very first render. */
export function Curtain() {
  const { phase, look } = useSyncExternalStore(subscribeCurtain, getCurtain, getCurtain);

  // The phone's splash leaves once its copy is in place, so the change can't be seen.
  useEffect(() => {
    const timer = setTimeout(SplashScreen.hide, SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  if (phase === 'gone') return null;
  return <Cover phase={phase} splash={look === 'splash'} />;
}

function Cover({ phase, splash }: { phase: 'up' | 'lifting'; splash: boolean }) {
  const reduceMotion = useReducedMotion();
  // At launch it is there from the start; later it closes over the screen.
  const cover = useSharedValue(splash ? 1 : 0);
  const scale = useSharedValue(1);
  const spinner = useCSSVariable('--color-content-muted');
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (splash) return;
    const timer = setTimeout(() => setSlow(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [splash]);

  useEffect(() => {
    const up = phase === 'up';
    const timing = { duration: up ? CLOSE_MS : splash ? SPLASH_LIFT_MS : LIFT_MS, easing: EASE_OUT };
    if (splash && !up && !reduceMotion) scale.set(withTiming(1.12, timing));
    cover.set(
      withTiming(up ? 1 : 0, timing, (finished) => {
        if (finished) scheduleOnRN(curtainSettled, phase);
      }),
    );
  }, [cover, phase, reduceMotion, scale, splash]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));
  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      // It blocks taps while it is up, never while it is lifting.
      pointerEvents={phase === 'up' ? 'auto' : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center bg-page"
      style={[StyleSheet.absoluteFill, splash ? { backgroundColor: SPLASH_BACKGROUND } : null, coverStyle]}>
      {/* The logo is for launch only: after signing in it would look like the app starting again. */}
      {splash ? (
        <Animated.View style={logoStyle}>
          <Image
            source={require('@/assets/images/splash-icon.png')}
            style={{ width: SPLASH_LOGO_SIZE, height: SPLASH_LOGO_SIZE }}
            contentFit="contain"
            onLoad={() => SplashScreen.hide()}
          />
        </Animated.View>
      ) : slow ? (
        <ActivityIndicator color={typeof spinner === 'string' ? spinner : undefined} />
      ) : null}
    </Animated.View>
  );
}
