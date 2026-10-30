import { useEffect } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { useMotionEnabled } from './useMotion';

type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: 'sm' | 'md' | 'lg' | 'pill';
  style?: StyleProp<ViewStyle>;
};

/** Loading placeholder with a soft pulse (static with reduced motion). Hidden from screen readers. */
export function Skeleton({ width = '100%', height, radius = 'sm', style }: SkeletonProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!motionEnabled) return;
    pulse.set(withRepeat(withTiming(0.55, { duration: theme.motion.slow * 3 }), -1, true));
    return () => cancelAnimation(pulse);
  }, [motionEnabled, pulse, theme.motion.slow]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return (
    <Animated.View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.block,
        { width, height: height ?? theme.spacing.lg, borderRadius: theme.radius[radius] },
        animated,
        style,
      ]}
    />
  );
}

/** Skeleton shaped like a photo card, for list loading states. */
export function SkeletonCard() {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.card} aria-hidden>
      <Skeleton height="auto" radius="md" style={styles.photo} />
      <Skeleton width="70%" height={theme.type.title3.lineHeight} />
      <Skeleton width="45%" height={theme.type.caption.lineHeight} />
      <Skeleton width="55%" height={theme.type.title2.lineHeight} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  block: { backgroundColor: t.colors.surfaceAlt },
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  photo: { aspectRatio: 16 / 10 },
}));
