import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type SplitRailProps = {
  /** Rupiah from picked-up rescue orders (price snapshot). */
  rescue: number;
  /** Rupiah from the canteens' production logs (current normal price). */
  regular: number;
  /** Row rails are thinner than the summary rail. */
  size?: 'row' | 'summary';
  /** Stagger position; only the first few rows animate. */
  index?: number;
  testID?: string;
};

/**
 * One full-width rail split into the two sales sources: rescue in the brand colour, regular in a
 * neutral tone. The width always represents the whole (100%), so the split is a composition, not a
 * comparison. A zero total draws an empty track rather than a decorative minimum. Grows once on
 * mount from the left; reduced motion shows the final rail.
 */
export function SplitRail({
  rescue,
  regular,
  size = 'summary',
  index = 0,
  testID,
}: SplitRailProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const total = rescue + regular;
  const rescueShare = total > 0 ? rescue / total : 0;
  const regularShare = total > 0 ? regular / total : 0;
  const progress = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(1);
      return;
    }
    progress.set(
      withDelay(
        Math.min(index, theme.motion.staggerMax) * theme.motion.staggerMs,
        withTiming(1, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [
    index,
    motionEnabled,
    progress,
    theme.motion.slow,
    theme.motion.staggerMs,
    theme.motion.staggerMax,
  ]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View
      style={[styles.track, size === 'row' ? styles.trackRow : styles.trackSummary]}
      aria-hidden
      testID={testID}
    >
      {total > 0 ? (
        <Animated.View style={[styles.grow, grow]}>
          {rescueShare > 0 ? (
            <View style={[styles.rescue, { width: `${rescueShare * 100}%` }]} />
          ) : null}
          {regularShare > 0 ? (
            <View style={[styles.regular, { width: `${regularShare * 100}%` }]} />
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    width: '100%',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  trackRow: { height: t.layout.salesBar },
  trackSummary: { height: t.layout.barTrack },
  grow: { flexDirection: 'row', height: '100%', width: '100%', transformOrigin: 'left center' },
  rescue: { height: '100%', backgroundColor: t.colors.salesRescue },
  regular: { height: '100%', backgroundColor: t.colors.salesRegular },
}));
