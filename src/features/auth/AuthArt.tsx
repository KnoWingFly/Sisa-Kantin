import { useEffect, useRef } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { easeInOut, easeOut, useMotionEnabled } from '@/components';
import { useTheme } from '@/theme';

/**
 * The "Sepiring" plate: concentric rings with a leaf seen from above. Purely decorative, drawn
 * from color tokens so it reads on the gradient in both themes. It scales in once and then floats
 * very slowly; reduced motion gets the final frame with no movement.
 */
export function AuthArt({
  style,
  reactionKey,
}: {
  style?: StyleProp<ViewStyle>;
  /** Changing this (the language) gives the plate one small sway. */
  reactionKey?: string | number;
}) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const entrance = useSharedValue(motionEnabled ? 0 : 1);
  const float = useSharedValue(0);
  const sway = useSharedValue(0);
  const previousReaction = useRef(reactionKey);
  const halfFloat = theme.motion.authArtFloatMs / 2;
  const halfSway = theme.motion.authArtSwayMs / 2;

  useEffect(() => {
    if (!motionEnabled) {
      entrance.set(1);
      float.set(0);
      return;
    }
    entrance.set(withTiming(1, { duration: theme.motion.authArtEntranceMs, easing: easeOut }));
    float.set(
      withDelay(
        theme.motion.slow,
        withRepeat(
          withSequence(
            withTiming(1, { duration: halfFloat, easing: easeInOut }),
            withTiming(0, { duration: halfFloat, easing: easeInOut }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [
    entrance,
    float,
    halfFloat,
    motionEnabled,
    theme.motion.authArtEntranceMs,
    theme.motion.slow,
  ]);

  useEffect(() => {
    if (previousReaction.current === reactionKey) return;
    previousReaction.current = reactionKey;
    if (!motionEnabled) {
      sway.set(0);
      return;
    }
    sway.set(
      withSequence(
        withTiming(1, { duration: halfSway, easing: easeInOut }),
        withTiming(0, { duration: halfSway, easing: easeInOut }),
      ),
    );
  }, [halfSway, motionEnabled, reactionKey, sway]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: entrance.get(),
    transform: [
      { translateY: -float.get() * theme.motion.authArtFloatPx },
      { rotate: `${sway.get() * theme.motion.authArtSwayDeg}deg` },
      {
        scale: theme.motion.authArtScaleFrom + (1 - theme.motion.authArtScaleFrom) * entrance.get(),
      },
    ],
  }));

  return (
    <Animated.View
      accessible={false}
      aria-hidden
      pointerEvents="none"
      style={[style, animatedStyle]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 420 420" fill="none">
        <Circle
          cx="210"
          cy="210"
          r="198"
          stroke={theme.colors.heroTile}
          strokeWidth={theme.layout.hairline}
        />
        <Circle
          cx="210"
          cy="210"
          r="162"
          stroke={theme.colors.heroTile}
          strokeWidth={theme.layout.hairline}
        />
        <Circle
          cx="210"
          cy="210"
          r="186"
          stroke={theme.colors.heroTile}
          strokeDasharray="3 12"
          strokeWidth={theme.layout.focusRingWidth}
        />
        <Circle
          cx="210"
          cy="210"
          r="126"
          fill={theme.colors.heroTile}
          stroke={theme.colors.heroTile}
          strokeWidth={theme.layout.hairline}
        />
        <Circle
          cx="210"
          cy="210"
          r="92"
          stroke={theme.colors.onHero}
          strokeWidth={theme.layout.hairline}
        />
        <Path
          d="M212 150 C 258 166 276 224 254 274 C 240 305 218 318 198 322 C 181 265 179 209 212 150 Z"
          fill={theme.colors.onHeroMuted}
        />
        <Path
          d="M198 322 C 207 273 226 222 244 186"
          stroke={theme.colors.navy}
          strokeLinecap="round"
          strokeWidth={theme.spacing.xs}
        />
        <Path
          d="M212 150 C 200 174 194 198 194 222"
          stroke={theme.colors.navy}
          strokeLinecap="round"
          strokeWidth={theme.layout.hairline}
        />
      </Svg>
    </Animated.View>
  );
}
