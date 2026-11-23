import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText, easeOut, useMotionEnabled } from '@/components';
import { layout, makeStyles, useTheme } from '@/theme';

type RangeBandProps = {
  /** 10th percentile, already rounded. */
  low: number;
  /** 90th percentile, already rounded. */
  high: number;
  /** Point forecast, already rounded. */
  point: number;
  /** Full sentence for screen readers (the numbers are printed in the caption too). */
  label: string;
};

/** Width reserved for each number label (a theme token; wide enough for three digits). */
const LABEL_WIDTH = layout.predictionBandLabelWidth;

/**
 * The likely leftover range: a quiet track, a primary band from low to high and a marker at the
 * point forecast. The forecast is printed above the marker and the low/high bounds under the
 * band's ends, so the chart reads without the caption. The band sweeps in once; reduced motion
 * shows it at rest.
 */
export function RangeBand({ low, high, point, label }: RangeBandProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const progress = useSharedValue(motionEnabled ? 0 : 1);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(1);
      return;
    }
    progress.set(withTiming(1, { duration: theme.motion.slow, easing: easeOut }));
  }, [motionEnabled, progress, theme.motion.slow]);

  // ~10% headroom keeps the high end and the marker away from the track's rounded end.
  const domain = Math.max(1, Math.ceil(Math.max(high, point) * 1.1));
  const left = clamp((low / domain) * 100);
  const width = Math.max(0, clamp(((high - low) / domain) * 100));
  const dotLeft = clamp((point / domain) * 100);
  const hasSpread = high > low;

  // Pixel positions for the number labels (they need clamping and collision handling).
  const measured = trackWidth > 0;
  const pointX = placeCentered((point / domain) * trackWidth, trackWidth);
  const ends = placeEnds((low / domain) * trackWidth, (high / domain) * trackWidth, trackWidth);

  const bandStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.6 + progress.get() * 0.4 }],
  }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  function onLayout(e: LayoutChangeEvent) {
    const next = e.nativeEvent.layout.width;
    setTrackWidth((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
  }

  return (
    <View style={styles.wrap} accessible accessibilityLabel={label} onLayout={onLayout}>
      {/* Forecast value, above the marker. */}
      <View style={styles.rail} aria-hidden>
        {measured ? (
          <Animated.View style={[styles.label, { left: pointX }, labelStyle]}>
            <AppText variant="labelSm" style={styles.pointText}>
              {point}
            </AppText>
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.track} aria-hidden>
        <Animated.View
          style={[
            styles.band,
            { left: `${left}%` as `${number}%`, width: `${width}%` as `${number}%` },
            bandStyle,
          ]}
        />
        <Animated.View style={[styles.dot, { left: `${dotLeft}%` as `${number}%` }, dotStyle]} />
      </View>

      {/* Low and high bounds, under the band's ends. */}
      <View style={styles.rail} aria-hidden>
        {measured && hasSpread ? (
          <>
            <Animated.View style={[styles.label, { left: ends.low }, labelStyle]}>
              <AppText variant="captionXs" color="textMuted" style={styles.endText}>
                {low}
              </AppText>
            </Animated.View>
            <Animated.View style={[styles.label, { left: ends.high }, labelStyle]}>
              <AppText variant="captionXs" color="textMuted" style={styles.endText}>
                {high}
              </AppText>
            </Animated.View>
          </>
        ) : null}
      </View>
    </View>
  );
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Left offset (px) that centres a label on `centerX` while keeping it inside the track. */
function placeCentered(centerX: number, trackWidth: number): number {
  const maxLeft = Math.max(0, trackWidth - LABEL_WIDTH);
  return Math.max(0, Math.min(maxLeft, centerX - LABEL_WIDTH / 2));
}

/** Left offsets (px) for the low/high labels; pushes them apart so they never overlap. */
function placeEnds(lowX: number, highX: number, trackWidth: number): { low: number; high: number } {
  const maxLeft = Math.max(0, trackWidth - LABEL_WIDTH);
  let lowLeft = placeCentered(lowX, trackWidth);
  let highLeft = placeCentered(highX, trackWidth);
  if (highLeft - lowLeft < LABEL_WIDTH) {
    const mid = (lowLeft + highLeft) / 2;
    lowLeft = mid - LABEL_WIDTH / 2;
    highLeft = mid + LABEL_WIDTH / 2;
    if (lowLeft < 0) {
      lowLeft = 0;
      highLeft = Math.min(maxLeft, LABEL_WIDTH);
    }
    if (highLeft > maxLeft) {
      highLeft = maxLeft;
      lowLeft = Math.max(0, maxLeft - LABEL_WIDTH);
    }
  }
  return { low: lowLeft, high: highLeft };
}

const useStyles = makeStyles((t) => ({
  wrap: { width: '100%', gap: t.spacing.xs / 2 },
  rail: { height: t.layout.predictionBandRailHeight, width: '100%' },
  label: {
    position: 'absolute',
    top: 0,
    width: LABEL_WIDTH,
    alignItems: 'center',
  },
  pointText: { textAlign: 'center', fontWeight: '700', fontVariant: ['tabular-nums'] },
  endText: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  track: {
    height: t.layout.predictionBandHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.stockTrack,
    justifyContent: 'center',
  },
  band: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
  dot: {
    position: 'absolute',
    width: t.layout.predictionBandDot,
    height: t.layout.predictionBandDot,
    marginLeft: -t.layout.predictionBandDot / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: t.layout.hairline * 2,
    borderColor: t.colors.primaryBright,
  },
}));
