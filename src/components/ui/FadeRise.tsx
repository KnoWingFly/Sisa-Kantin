import { useEffect, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { easeOut, useMotionEnabled } from './useMotion';

type FadeRiseProps = PropsWithChildren<{
  /** Position in the list when it first mounted; only the first `motion.staggerMax` items animate. */
  index?: number;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * List entrance (DESIGN.md section 6): fade plus an 8px rise, staggered 40ms, first 6 items only.
 * Runs once per mount: key it by a stable id so re-renders, Realtime updates, reordering and
 * breakpoint changes never replay it. Items past the first 6 (pagination) and reduced motion get
 * no animation. Children are tappable at once; the entrance never blocks input.
 */
export function FadeRise({ index = 0, style, children }: FadeRiseProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  // Decided on the first render only, so later index changes (sorting) cannot restart it.
  const [{ animate, delay }] = useState(() => ({
    animate: motionEnabled && index < theme.motion.staggerMax,
    delay: index * theme.motion.staggerMs,
  }));
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    progress.set(withDelay(delay, withTiming(1, { duration: theme.motion.slow, easing: easeOut })));
    // Unmounting mid-entrance leaves nothing running: Reanimated drops the animation with the view.
  }, [animate, delay, progress, theme.motion.slow]);

  const rise = theme.motion.entranceRise;
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * rise }],
  }));

  return <Animated.View style={[styles.root, style, animatedStyle]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
});
