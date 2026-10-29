import { useEffect } from 'react';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useMotionEnabled } from './useMotion';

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
  info: 'primary',
};

/** Short status message announced politely to screen readers. */
export function Toast({ message, tone = 'info', onHide, durationMs = 3000, testID }: ToastProps) {
  const styles = useStyles();
  const motionEnabled = useMotionEnabled();
  useEffect(() => {
    if (!onHide) return;
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [onHide, durationMs]);
  return (
    <Animated.View
      entering={motionEnabled ? FadeIn : undefined}
      exiting={motionEnabled ? FadeOut : undefined}
      style={styles.toast}
      role="status"
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      <Icon name={toneIcon[tone]} color={toneColor[tone]} />
      <AppText variant="bodyStrong" style={styles.text}>
        {message}
      </AppText>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.border,
    ...t.elevation,
  },
  text: { flexShrink: 1 },
}));
