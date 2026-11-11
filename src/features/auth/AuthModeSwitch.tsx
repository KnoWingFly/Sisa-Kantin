import { useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText, PressableScale, easeOut, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type AuthModeSwitchProps<T extends string> = {
  /** Group name for screen readers. */
  label: string;
  options: readonly { value: T; label: string; testID?: string }[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * Full-width Masuk / Daftar switch. The track is surfaceAlt; the selected segment is one
 * primary-filled pill that slides between the equal-width cells in `motion.base` (it jumps with
 * reduced motion and on resize). Each cell is a tab for screen readers.
 */
export function AuthModeSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
}: AuthModeSwitchProps<T>) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [cellWidth, setCellWidth] = useState(0);
  const position = useSharedValue(index);
  const lastIndex = useRef(index);

  useEffect(() => {
    if (lastIndex.current === index) return;
    lastIndex.current = index;
    position.set(
      motionEnabled ? withTiming(index, { duration: theme.motion.base, easing: easeOut }) : index,
    );
  }, [index, motionEnabled, position, theme.motion.base]);

  const onLayout = (event: LayoutChangeEvent) => {
    const inner = event.nativeEvent.layout.width - theme.spacing.xs * 2;
    const gap = theme.spacing.xs;
    const next = Math.max(0, (inner - gap * (options.length - 1)) / options.length);
    if (Math.abs(next - cellWidth) > 1) setCellWidth(next);
  };

  const step = cellWidth + theme.spacing.xs;
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * step }],
  }));
  const measured = cellWidth > 0;

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="tablist"
      onLayout={onLayout}
      style={styles.track}
    >
      {measured ? (
        <Animated.View
          aria-hidden
          pointerEvents="none"
          style={[styles.indicator, { width: cellWidth }, indicatorStyle]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            accessibilityLabel={option.label}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            containerStyle={styles.flex}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={[styles.option, selected && !measured ? styles.selectedFallback : null]}
            testID={option.testID}
          >
            <AppText
              align="center"
              color={selected ? 'onPrimary' : 'textMuted'}
              numberOfLines={1}
              style={selected ? styles.selectedText : null}
              variant="bodyStrong"
            >
              {option.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    flexDirection: 'row',
    gap: t.spacing.xs,
    padding: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  flex: { flex: 1, minWidth: 0 },
  indicator: {
    position: 'absolute',
    top: t.spacing.xs,
    bottom: t.spacing.xs,
    left: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
  },
  option: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: t.layout.buttonHeightCompact,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.pill,
  },
  selectedFallback: { backgroundColor: t.colors.primary },
  selectedText: { fontWeight: t.type.bodyStrong.fontWeight },
}));
