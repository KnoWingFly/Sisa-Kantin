import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { Icon } from './Icon';
import { easeOut, useMotionEnabled } from './useMotion';

type CheckSuccessProps = {
  /** 'sm' inline (order reserved), 'md' dialog (Akun siap), 'lg' result card (pickup confirmed). */
  size?: 'sm' | 'md' | 'lg';
  testID?: string;
};

/**
 * Success check (DESIGN.md section 6): a green disc grows in and the tick pops after it, once on
 * mount. Decorative; the success text next to it is what screen readers announce. Static with
 * reduced motion.
 */
export function CheckSuccess({ size = 'md', testID }: CheckSuccessProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const m = theme.motion;
  const disc = useSharedValue(motionEnabled ? 0 : 1);
  const tick = useSharedValue(motionEnabled ? m.successTickFrom : 1);

  useEffect(() => {
    if (!motionEnabled) return;
    disc.set(withTiming(1, { duration: m.base, easing: easeOut }));
    tick.set(withDelay(m.fast, withSpring(1, m.settleSpring)));
    // Re-running (e.g. reduced motion toggled) only animates toward the resting values again.
  }, [motionEnabled, disc, tick, m]);

  const discStyle = useAnimatedStyle(() => ({
    opacity: disc.get(),
    transform: [{ scale: m.successScaleFrom + (1 - m.successScaleFrom) * disc.get() }],
  }));
  const tickStyle = useAnimatedStyle(() => ({ transform: [{ scale: tick.get() }] }));

  return (
    <Animated.View style={[styles.disc, styles[size], discStyle]} aria-hidden testID={testID}>
      <Animated.View style={tickStyle}>
        <Icon name="check" color="onPrimary" size={size === 'sm' ? undefined : 'xl'} />
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  disc: {
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: { width: t.spacing.xxl, height: t.spacing.xxl },
  md: { width: t.layout.iconTileLg + t.spacing.sm, height: t.layout.iconTileLg + t.spacing.sm },
  lg: { width: t.layout.fabSize, height: t.layout.fabSize },
}));
