import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { Easing, useReducedMotion as useReducedMotionAtStart } from 'react-native-reanimated';

/** The one easing curve for every timed animation (DESIGN.md section 6: ease-out). */
export const easeOut = Easing.out(Easing.cubic);

/** Symmetric easing for a back-and-forth loop (onboarding image float). */
export const easeInOut = Easing.inOut(Easing.cubic);

/**
 * Live "reduce motion" setting shared by every animated component. Reanimated's own hook only
 * reads the setting once at start-up, so this store also listens to AccessibilityInfo, which
 * React Native Web backs with a guarded matchMedia('(prefers-reduced-motion: reduce)'). One
 * subscription serves the whole app; it is removed when the last component unmounts.
 */
let reduced: boolean | null = null;
const listeners = new Set<() => void>();
let subscription: { remove: () => void } | null = null;

function setReduced(next: boolean) {
  if (reduced === next) return;
  reduced = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!subscription) {
    subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    // The native value can differ from the start-up snapshot; read it once.
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => undefined);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && subscription) {
      subscription.remove();
      subscription = null;
    }
  };
}

/** True while the system asks for reduced motion. */
export function useReducedMotion(): boolean {
  const atStart = useReducedMotionAtStart();
  return useSyncExternalStore(
    subscribe,
    () => reduced ?? atStart,
    () => atStart,
  );
}

/**
 * True when animations that move, scale, slide or shimmer should run (DESIGN.md section 6:
 * reduced motion gets none; opacity-only or instant changes are fine).
 */
export function useMotionEnabled(): boolean {
  return !useReducedMotion();
}
