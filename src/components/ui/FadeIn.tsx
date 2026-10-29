import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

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
  const entering = motionEnabled
    ? FadeInDown.duration(theme.motion.slow)
        .delay(step * theme.motion.staggerMs)
        .withInitialValues({ opacity: 0, transform: [{ translateY: theme.motion.entranceRise }] })
    : undefined;
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}
