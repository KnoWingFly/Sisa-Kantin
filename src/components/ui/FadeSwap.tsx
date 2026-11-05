import { useLayoutEffect, useRef, type PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { easeOut, useMotionEnabled } from './useMotion';

type FadeSwapProps = PropsWithChildren<{
  /** When this changes (not on mount), the content fades in again. */
  swapKey: string | number | boolean;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Softens a content swap in place ("Hasil pencarian" vs "Penyelamatan tersedia"): the new content
 * fades in over `motion.base` instead of popping. Opacity only, children stay mounted (no state
 * loss, no layout jump of its own); instant with reduced motion.
 */
export function FadeSwap({ swapKey, style, children }: FadeSwapProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const opacity = useSharedValue(1);
  const previous = useRef(swapKey);

  // Layout effect: hide before the browser paints the new content, then fade it in.
  useLayoutEffect(() => {
    if (previous.current === swapKey) return;
    previous.current = swapKey;
    if (!motionEnabled) return;
    opacity.set(0);
    opacity.set(withTiming(1, { duration: theme.motion.base, easing: easeOut }));
  }, [swapKey, motionEnabled, opacity, theme.motion.base]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
