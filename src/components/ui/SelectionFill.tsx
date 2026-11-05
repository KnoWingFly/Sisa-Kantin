import { useEffect } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { easeOut } from './useMotion';

type SelectionFillProps = {
  active: boolean;
  /** Background color and radius of the fill (usually the parent's selected style). */
  style: StyleProp<ViewStyle>;
};

/**
 * Selected-state background that fades in and out behind a control's content (Chip, sidebar
 * item, Switch track) instead of snapping. Put it first inside the control so the content draws on
 * top. Opacity only, so it also runs with reduced motion; it starts in its final state (no
 * animation on mount) and never takes touches.
 */
export function SelectionFill({ active, style }: SelectionFillProps) {
  const theme = useTheme();
  const opacity = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    opacity.set(withTiming(active ? 1 : 0, { duration: theme.motion.fast, easing: easeOut }));
  }, [active, opacity, theme.motion.fast]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={[StyleSheet.absoluteFill, style, animatedStyle]}
    />
  );
}
