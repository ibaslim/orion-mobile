import { useReducedMotion } from 'react-native-reanimated';

/**
 * How a screen opens over another: it slides in from the right while the one below shifts back, the
 * same on every Android version (iOS always uses its own). A plain fade with reduced motion.
 */
export const useScreenAnimation = () => (useReducedMotion() ? 'fade' : 'ios_from_right');
