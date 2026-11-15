import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { easeInOut, easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type SproutProps = {
  /** Tablet and desktop hero: a slightly larger sprout. */
  wide?: boolean;
};

/**
 * The tiny garden in the Dampak hero: a potted sprout that grows in once (scale + rise) and then
 * sways very slowly. Both animations are transform/opacity only and stop entirely with reduced
 * motion. It is decorative, so it is hidden from screen readers.
 */
export function Sprout({ wide = false }: SproutProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const entrance = useSharedValue(motionEnabled ? 0 : 1);
  const sway = useSharedValue(0);

  useEffect(() => {
    if (!motionEnabled) {
      entrance.set(1);
      return;
    }
    entrance.set(
      withDelay(
        theme.motion.impactSproutDelayMs,
        withTiming(1, { duration: theme.motion.impactSproutMs, easing: easeOut }),
      ),
    );
  }, [entrance, motionEnabled, theme.motion.impactSproutDelayMs, theme.motion.impactSproutMs]);

  useEffect(() => {
    if (!motionEnabled) {
      sway.set(0);
      return;
    }
    sway.set(
      withDelay(
        theme.motion.impactSproutDelayMs + theme.motion.impactSproutMs,
        withRepeat(
          withTiming(1, { duration: theme.motion.impactSwayMs, easing: easeInOut }),
          -1,
          true,
        ),
      ),
    );
  }, [
    motionEnabled,
    sway,
    theme.motion.impactSproutDelayMs,
    theme.motion.impactSproutMs,
    theme.motion.impactSwayMs,
  ]);

  const grow = useAnimatedStyle(() => ({
    opacity: entrance.get(),
    transform: [{ scale: 0.62 + entrance.get() * 0.38 }, { translateY: (1 - entrance.get()) * 14 }],
  }));
  const rock = useAnimatedStyle(() => ({
    transform: [{ rotate: `${(sway.get() - 0.5) * theme.motion.impactSwayDeg}deg` }],
  }));

  return (
    <View
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, wide ? styles.frameWide : null]}
    >
      <Animated.View style={[styles.fill, styles.pivot, grow]}>
        <Animated.View style={[styles.fill, styles.pivot, rock]}>
          <Svg viewBox="0 0 120 150" width="100%" height="100%">
            <Ellipse cx={60} cy={138} rx={35} ry={7} fill={theme.colors.surfaceAlt} />
            <Path
              d="M60 135V54"
              stroke={theme.colors.success}
              strokeWidth={3}
              strokeLinecap="round"
            />
            <Path
              d="M60 104C44 103 33 92 32 76c16 2 26 12 28 28Z"
              fill={theme.colors.successSoft}
              stroke={theme.colors.success}
              strokeWidth={2}
            />
            <Path
              d="M60 86c16-1 27-12 28-28-16 2-26 12-28 28Z"
              fill={theme.colors.success}
              opacity={0.88}
            />
            <Path
              d="M60 68c-11-1-19-9-20-21 12 1 19 9 20 21Z"
              fill={theme.colors.successSoft}
              opacity={0.7}
              stroke={theme.colors.success}
              strokeWidth={2}
            />
            <Path
              d="M41 133h38l-4 13H45z"
              fill={theme.colors.primarySoft}
              stroke={theme.colors.primary}
              strokeWidth={2}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  frame: {
    width: t.layout.impactSproutWidth,
    height: t.layout.impactSproutHeight,
  },
  frameWide: {
    width: t.layout.impactSproutWideWidth,
    height: t.layout.impactSproutWideHeight,
  },
  fill: { flex: 1 },
  pivot: { transformOrigin: '50% 92%' },
}));
