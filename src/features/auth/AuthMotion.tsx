import { useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type SwapRiseProps = PropsWithChildren<{
  /** When this changes after mount, the block fades and rises into place. */
  swapKey: string | number | boolean;
  /** Extra delay so several blocks can cascade. */
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Auth copy swap (DESIGN.md section 6): the new copy fades in over `authCopyMs` while settling
 * up from `authCopyRise`. Used on language and mode changes so text never hard-cuts, but never
 * on mount. Opacity and transform only; reduced motion updates instantly.
 */
export function SwapRise({ swapKey, delayMs = 0, style, children }: SwapRiseProps) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const progress = useSharedValue(1);
  const previous = useRef(swapKey);

  // Layout effect: hide before the browser paints the new copy, then fade it in.
  useLayoutEffect(() => {
    if (previous.current === swapKey) return;
    previous.current = swapKey;
    if (!motionEnabled) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(
      withDelay(delayMs, withTiming(1, { duration: theme.motion.authCopyMs, easing: easeOut })),
    );
  }, [delayMs, motionEnabled, progress, swapKey, theme.motion.authCopyMs]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    const floor = theme.motion.authCopyMinOpacity;
    return {
      opacity: floor + (1 - floor) * value,
      transform: [{ translateY: (1 - value) * theme.motion.authCopyRise }],
    };
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

type FieldRevealProps = PropsWithChildren<{
  /** Whether the field belongs to the current form. */
  visible: boolean;
  /** Delay before an unfolding field starts, so two fields can stagger. */
  delayMs?: number;
  /**
   * First-layout height guess. Native layouts can report their size one frame late; starting from
   * this keeps the field visible instead of stuck at zero.
   */
  fallbackHeight?: number;
}>;

/**
 * Mode-only field insertion: measures the field and unfolds it from zero height, then collapses
 * it back before unmounting the inputs (so hidden fields can never take focus). The wrapper sits
 * in the form's normal flow, so fields below move with it frame by frame. Reduced motion toggles
 * it instantly.
 *
 * The content is positioned absolutely so it lays out at its natural height even while the clip
 * is still at zero. That keeps measurement reliable on native (where a zero-height parent can
 * skip child layout) and means `onLayout` only fires when the field really changes height.
 */
export function FieldReveal({
  visible,
  delayMs = 0,
  fallbackHeight = 0,
  children,
}: FieldRevealProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const [rendered, setRendered] = useState(visible);
  const [measured, setMeasured] = useState(fallbackHeight);
  const progress = useSharedValue(visible ? 1 : 0);
  const clipPad = theme.motion.authFieldClipPad;

  // Keep the inputs mounted while unfolding, and drop them immediately when motion is off.
  if (visible && !rendered) setRendered(true);
  if (!visible && !motionEnabled && rendered) setRendered(false);

  useEffect(() => {
    if (visible) {
      if (!motionEnabled) {
        progress.set(1);
        return;
      }
      progress.set(
        withDelay(
          delayMs,
          withTiming(1, { duration: theme.motion.authFieldUnfoldMs, easing: easeOut }),
        ),
      );
      return;
    }

    if (!motionEnabled) {
      progress.set(0);
      return;
    }
    progress.set(
      withTiming(0, { duration: theme.motion.authFieldCollapseMs, easing: easeOut }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(setRendered, false);
      }),
    );
  }, [
    delayMs,
    motionEnabled,
    progress,
    theme.motion.authFieldCollapseMs,
    theme.motion.authFieldUnfoldMs,
    visible,
  ]);

  const onContentLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0 && Math.abs(next - measured) > 0.5) setMeasured(next);
  };

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    // The clip keeps `clipPad` of room above the field for the lifted label. `marginTop` gives
    // that room back to the form flow, so the field stays exactly where it was.
    return {
      height: (measured + clipPad) * value,
      marginTop: -clipPad * value,
      opacity: value,
      transform: [{ translateY: (1 - value) * theme.motion.authFieldRise }],
    };
  });

  return (
    <Animated.View
      aria-hidden={!visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      pointerEvents={visible ? 'auto' : 'none'}
      style={[styles.clip, animatedStyle]}
    >
      <View
        collapsable={false}
        onLayout={onContentLayout}
        style={[styles.content, { top: clipPad }]}
      >
        {rendered ? children : null}
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles(() => ({
  clip: { overflow: 'hidden' },
  content: { position: 'absolute', left: 0, right: 0 },
}));
