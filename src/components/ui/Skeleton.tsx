import { useEffect } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  makeMutable,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, motion, useTheme } from '@/theme';

import { useMotionEnabled } from './useMotion';

type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: 'sm' | 'md' | 'lg' | 'pill';
  style?: StyleProp<ViewStyle>;
};

/**
 * One shimmer clock (0 to 1, repeating) shared by every Skeleton on screen, so a loading list runs
 * one animation, not one per block. It starts with the first shimmering Skeleton and is cancelled
 * when the last one unmounts.
 */
const shimmerClock = makeMutable(0);
let shimmerUsers = 0;

function useShimmerClock(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    shimmerUsers += 1;
    if (shimmerUsers === 1) {
      shimmerClock.set(0);
      shimmerClock.set(
        withRepeat(withTiming(1, { duration: motion.shimmerMs, easing: Easing.linear }), -1),
      );
    }
    return () => {
      shimmerUsers -= 1;
      if (shimmerUsers === 0) cancelAnimation(shimmerClock);
    };
  }, [enabled]);
}

/**
 * Loading placeholder with a highlight sweeping across it (DESIGN.md section 6). Static with
 * reduced motion. Hidden from screen readers.
 */
export function Skeleton({ width = '100%', height, radius = 'sm', style }: SkeletonProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  useShimmerClock(motionEnabled);
  const blockWidth = useSharedValue(0);
  const onLayout = (event: LayoutChangeEvent) => blockWidth.set(event.nativeEvent.layout.width);

  const band = theme.motion.shimmerBand;
  const sweep = useAnimatedStyle(() => {
    const w = blockWidth.get();
    const bandWidth = w * band;
    return {
      // Hidden until measured, so the band never sits still at the left edge.
      opacity: w > 0 ? 1 : 0,
      transform: [{ translateX: -bandWidth + shimmerClock.get() * (w + bandWidth) }],
    };
  });

  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      onLayout={motionEnabled ? onLayout : undefined}
      style={[
        styles.block,
        { width, height: height ?? theme.spacing.lg, borderRadius: theme.radius[radius] },
        style,
      ]}
    >
      {motionEnabled ? (
        <Animated.View
          style={[styles.band, { width: `${band * 100}%` }, sweep]}
          pointerEvents="none"
        >
          <LinearGradient
            colors={[theme.colors.shimmerEdge, theme.colors.shimmer, theme.colors.shimmerEdge]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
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
  block: { backgroundColor: t.colors.surfaceAlt, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  photo: { aspectRatio: 16 / 10 },
}));
