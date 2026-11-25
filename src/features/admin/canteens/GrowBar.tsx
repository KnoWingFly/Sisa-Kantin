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

type GrowBarProps = {
  /** 0 to 1 of the track. */
  fraction: number;
  index?: number;
  /** Dimmed bars keep the same geometry but not the accent colour. */
  dim?: boolean;
  height?: number;
};

/** Thin horizontal rail that fills from the left once per mount. */
export function GrowBar({ fraction, index = 0, dim = false, height }: GrowBarProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const target = Math.max(0, Math.min(1, fraction));
  const progress = useSharedValue(motionEnabled ? 0 : target);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(target);
      return;
    }
    progress.set(
      withDelay(
        index * theme.motion.staggerMs,
        withTiming(target, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [index, motionEnabled, progress, target, theme.motion.slow, theme.motion.staggerMs]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={[styles.track, height ? { height } : null]} aria-hidden>
      <Animated.View style={[styles.fill, dim ? styles.fillDim : null, fill]} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    height: t.layout.barTrack,
    width: '100%',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
  fillDim: { backgroundColor: t.colors.stockTrack },
}));
