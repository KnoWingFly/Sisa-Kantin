import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { useMotionEnabled } from './useMotion';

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

/** Brand-colored switch drawn with Views, so the thumb and track look the same on every platform. */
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
  const thumbStyle = useAnimatedStyle(() => {
    const { width, thumb } = theme.layout.switchTrack;
    // Travel = track width minus the thumb and the padding on both sides (2 × border + inset).
    const x = value ? width - thumb - theme.layout.hairline * 2 - theme.spacing.xs : 0;
    return {
      transform: [
        { translateX: motionEnabled ? withTiming(x, { duration: theme.motion.base }) : x },
      ],
    };
  });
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
      <View style={[styles.track, value ? styles.trackOn : styles.trackOff]}>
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
