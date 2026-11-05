import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, Icon, PressableScale, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type HeartButtonProps = {
  /** Menu name for the accessible label. */
  name: string;
  bookmarked: boolean;
  onToggle: () => void;
  testID?: string;
};

/**
 * Bookmark toggle for a menu (44px target, no background). Off = outline heart in textMuted;
 * on = solid heart in the danger color. The heart pops when saved and dips when removed (not with
 * reduced motion); the pressed state tells screen readers, so color is never the only signal.
 */
export function HeartButton({ name, bookmarked, onToggle, testID }: HeartButtonProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const previous = useRef(bookmarked);

  useEffect(() => {
    if (previous.current === bookmarked) return;
    previous.current = bookmarked;
    if (!motionEnabled) return;
    scale.set(
      bookmarked
        ? withSequence(
            withTiming(theme.motion.heartPopScale, {
              duration: theme.motion.fast,
              easing: easeOut,
            }),
            withSpring(1, theme.motion.settleSpring),
          )
        : withSequence(
            withTiming(theme.motion.heartDipScale, {
              duration: theme.motion.fast,
              easing: easeOut,
            }),
            withTiming(1, { duration: theme.motion.base, easing: easeOut }),
          ),
    );
  }, [bookmarked, motionEnabled, scale, theme.motion]);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={
        bookmarked ? t('bookmarks.removeA11y', { name }) : t('bookmarks.addA11y', { name })
      }
      accessibilityState={{ selected: bookmarked }}
      aria-pressed={bookmarked}
      onPress={onToggle}
      testID={testID}
      style={styles.base}
    >
      <Animated.View style={animated}>
        <Icon
          name="heart"
          size="lg"
          filled={bookmarked}
          color={bookmarked ? 'danger' : 'textMuted'}
        />
      </Animated.View>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
