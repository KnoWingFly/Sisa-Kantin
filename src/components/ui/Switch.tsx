import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { SelectionFill } from './SelectionFill';
import { easeOut, useMotionEnabled } from './useMotion';

type SwitchProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  /** Optional state text after the label, e.g. "Aktif". */
  stateLabel?: string;
  /** Keep the label for screen readers only (compact rows that already show the name). */
  labelHidden?: boolean;
  testID?: string;
};

/**
 * Brand-colored switch drawn with Views, so the thumb and track look the same on every platform.
 * The thumb slides and the brand fill fades in (slide skipped with reduced motion); it starts in
 * its final position, so nothing animates on mount or when a list re-renders.
 */
export function Switch({
  label,
  value,
  onValueChange,
  disabled = false,
  stateLabel,
  labelHidden = false,
  testID,
}: SwitchProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const { width, thumb } = theme.layout.switchTrack;
  // Travel = track width minus the thumb and the padding on both sides (2 × border + inset).
  const travel = width - thumb - theme.layout.hairline * 2 - theme.spacing.xs;
  const position = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    const target = value ? 1 : 0;
    position.set(
      motionEnabled ? withTiming(target, { duration: theme.motion.base, easing: easeOut }) : target,
    );
  }, [value, motionEnabled, position, theme.motion.base]);
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * travel }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={[styles.row, disabled ? styles.disabled : null]}
      testID={testID}
    >
      <View style={[styles.text, labelHidden ? styles.hidden : null]}>
        <AppText variant="label">{label}</AppText>
        {stateLabel ? (
          <AppText variant="caption" color="textMuted">
            {stateLabel}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.track, styles.trackOff]}>
        <SelectionFill active={value} style={[styles.trackFill, styles.trackOn]} />
        <Animated.View
          style={[styles.thumb, value ? styles.thumbOn : styles.thumbOff, thumbStyle]}
        />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget,
    borderRadius: t.radius.md,
  },
  text: { flexShrink: 1, gap: t.spacing.xs / 2 },
  track: {
    width: t.layout.switchTrack.width,
    height: t.layout.switchTrack.height,
    justifyContent: 'center',
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.xs / 2,
    borderWidth: t.layout.hairline,
  },
  trackOn: { backgroundColor: t.colors.primaryBright, borderColor: t.colors.primaryBright },
  trackOff: { backgroundColor: t.colors.surfaceAlt, borderColor: t.colors.borderInput },
  // The "on" fill covers the border too, so the track reads as one brand-colored pill.
  trackFill: { borderRadius: t.radius.pill, margin: -t.layout.hairline },
  thumb: {
    width: t.layout.switchTrack.thumb,
    height: t.layout.switchTrack.thumb,
    borderRadius: t.radius.pill,
  },
  thumbOn: { backgroundColor: t.colors.onHero },
  thumbOff: { backgroundColor: t.colors.borderInput },
  disabled: { opacity: t.opacity.disabled },
  hidden: { display: 'none' },
}));
