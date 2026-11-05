import { useEffect, useRef, type PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { useMotionEnabled } from './useMotion';

type PopOnChangeProps = PropsWithChildren<{
  /** The content pops when this changes after mount (and `active` is true). */
  trigger?: string | number | boolean;
  /** Pop is skipped while false (e.g. a nav item that just became inactive). Default true. */
  active?: boolean;
  /** Also pop on the first mount (a badge that appears while the screen is open). */
  popOnMount?: boolean;
  /** Scale it starts from before springing back to 1 (a motion token). */
  from: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'auto' | 'box-none' | 'box-only';
}>;

/**
 * Small scale pop that settles with a spring (notification badge appearing, a nav icon becoming
 * active, a success toast icon). Transform only; none with reduced motion.
 */
export function PopOnChange({
  trigger,
  active = true,
  popOnMount = false,
  from,
  style,
  pointerEvents,
  children,
}: PopOnChangeProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(motionEnabled && active && popOnMount ? from : 1);
  const previous = useRef(trigger);
  const mounted = useRef(false);

  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    const changed = previous.current !== trigger;
    previous.current = trigger;
    if (!motionEnabled || !active) return;
    if (first ? !popOnMount : !changed) return;
    scale.set(from);
    scale.set(withSpring(1, theme.motion.settleSpring));
  }, [trigger, active, popOnMount, from, motionEnabled, scale, theme.motion.settleSpring]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[style, animatedStyle]} pointerEvents={pointerEvents}>
      {children}
    </Animated.View>
  );
}
