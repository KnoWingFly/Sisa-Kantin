import { useEffect } from 'react';
import type { PropsWithChildren } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useMotionEnabled } from './useMotion';

type FadeInProps = PropsWithChildren<{
  /** Position in a list; only the first few items are staggered. */
  index?: number;
  style?: StyleProp<ViewStyle>;
}>;

/** List entrance: fade plus an 8px rise, staggered 40ms, at most 6 items. No movement with reduced motion. */
export function FadeIn({ index = 0, style, children }: FadeInProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const step = Math.min(index, theme.motion.staggerMax - 1);

  const opacity = useSharedValue(motionEnabled ? 0 : 1);
  const translateY = useSharedValue(motionEnabled ? theme.motion.entranceRise : 0);

  useEffect(() => {
    if (!motionEnabled) {
      opacity.set(1);
      translateY.set(0);
      return;
    }
    const delay = step * theme.motion.staggerMs;
    opacity.set(
      withDelay(
        delay,
        withTiming(1, {
          duration: theme.motion.slow,
          easing: Easing.out(Easing.cubic),
        }),
      ),
    );
    translateY.set(
      withDelay(
        delay,
        withTiming(0, {
          duration: theme.motion.slow,
          easing: Easing.out(Easing.cubic),
        }),
      ),
    );
  }, [motionEnabled, step, theme.motion.slow, theme.motion.staggerMs, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  return (
    <Animated.View style={[styles.root, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
});
