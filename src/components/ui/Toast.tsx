import { useEffect } from 'react';
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PopOnChange } from './PopOnChange';
import { easeOut, useMotionEnabled } from './useMotion';

export type ToastTone = 'success' | 'danger' | 'info';

type ToastProps = {
  message: string;
  tone?: ToastTone;
  /** Called after `durationMs`; omit to keep the toast until the parent removes it. */
  onHide?: () => void;
  durationMs?: number;
  testID?: string;
};

const toneIcon: Record<ToastTone, IconName> = {
  success: 'circle-check',
  danger: 'circle-alert',
  info: 'info',
};
const toneColor: Record<ToastTone, keyof ColorTokens> = {
  success: 'success',
  danger: 'danger',
  info: 'primaryText',
};

/**
 * Short status message announced politely to screen readers. It floats over the top of its parent
 * (it never pushes content), fades and rises in, fades out, and a success toast pops its check
 * (the "saved" check animation). Reduced motion: it appears and disappears without movement.
 */
export function Toast({ message, tone = 'info', onHide, durationMs = 3000, testID }: ToastProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const enter = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (!motionEnabled) return;
    enter.set(withTiming(1, { duration: theme.motion.base, easing: easeOut }));
  }, [motionEnabled, enter, theme.motion.base]);

  useEffect(() => {
    if (!onHide) return;
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [onHide, durationMs]);

  const rise = theme.motion.toastRise;
  const enterStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateY: (1 - enter.get()) * -rise }],
  }));

  return (
    <Animated.View
      // Reanimated's layout animation (also implemented on web); opacity only.
      exiting={motionEnabled ? FadeOut.duration(theme.motion.fast) : undefined}
      style={styles.float}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[styles.toast, enterStyle]}
        role="status"
        accessibilityLiveRegion="polite"
        testID={testID}
      >
        <PopOnChange from={theme.motion.successScaleFrom} popOnMount={tone === 'success'}>
          <Icon name={toneIcon[tone]} color={toneColor[tone]} />
        </PopOnChange>
        <AppText variant="bodyStrong" style={styles.text}>
          {message}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  // Floats at the top of its parent so showing or hiding it never shifts the layout.
  float: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: t.layout.floatLayer,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    width: '100%',
    maxWidth: t.layout.dialogWidth,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surface,
    ...t.floating,
  },
  text: { flexShrink: 1 },
}));
