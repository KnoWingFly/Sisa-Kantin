import { useReducedMotion } from 'react-native-reanimated';

/** True when animations that move things should run (DESIGN.md section 6: reduced motion gets none). */
export function useMotionEnabled(): boolean {
  return !useReducedMotion();
}
