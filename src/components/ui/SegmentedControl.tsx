import { useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { easeOut, useMotionEnabled } from './useMotion';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** Shorter visible text (e.g. "ID"); `label` stays the accessible name. */
  shortLabel?: string;
  icon?: IconName;
  testID?: string;
};

type SegmentedControlProps<T extends string> = {
  /** Group name for screen readers. */
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Show only the icons; labels remain the accessible names. */
  iconOnly?: boolean;
  /** 'hero' sits on the gradient header: translucent track, white selected pill. */
  tone?: 'default' | 'hero';
};

/**
 * Single-choice control. Each option is a radio button for screen readers. The selected pill is
 * one indicator that slides between the equal-width options (it jumps with reduced motion, and
 * on resize so a breakpoint change never leaves it mid-way); until the track is measured the
 * selected option draws its own pill.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  iconOnly = false,
  tone = 'default',
}: SegmentedControlProps<T>) {
  const hero = tone === 'hero';
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  // Width of one option (all options are flex: 1); 0 until the track is measured.
  const [cellWidth, setCellWidth] = useState(0);
  const gap = theme.spacing.xs;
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
    const next = Math.max(0, (inner - gap * (options.length - 1)) / options.length);
    if (Math.abs(next - cellWidth) > 1) setCellWidth(next);
  };

  // Recomputed from the measured width on every resize, so a breakpoint change never leaves the
  // pill mid-way.
  const step = cellWidth + gap;
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * step }],
  }));
  const measured = cellWidth > 0;

  return (
    <View
      style={[styles.track, hero ? styles.trackHero : null]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={onLayout}
    >
      {measured ? (
        <Animated.View
          pointerEvents="none"
          aria-hidden
          style={[
            styles.indicator,
            styles.selected,
            hero ? styles.selectedHero : null,
            { width: cellWidth },
            indicatorStyle,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            containerStyle={styles.flex}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={[
              styles.option,
              hero ? styles.optionHero : null,
              selected && !measured
                ? hero
                  ? [styles.selected, styles.selectedHero]
                  : styles.selected
                : null,
            ]}
            testID={option.testID}
          >
            {option.icon ? (
              <Icon
                name={option.icon}
                size="md"
                color={
                  selected ? (hero ? 'navy' : 'primaryText') : hero ? 'onHeroMuted' : 'textMuted'
                }
              />
            ) : null}
            {iconOnly ? null : (
              <AppText
                variant="label"
                color={
                  selected ? (hero ? 'navy' : 'primaryText') : hero ? 'onHeroMuted' : 'textMuted'
                }
                numberOfLines={1}
                style={selected ? styles.selectedText : null}
              >
                {option.shortLabel ?? option.label}
              </AppText>
            )}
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
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  trackHero: { borderRadius: t.radius.pill, backgroundColor: t.colors.scrim },
  flex: { flex: 1, minWidth: 0 },
  // Sliding selected pill, behind the options (same inset as the track padding).
  indicator: {
    position: 'absolute',
    top: t.spacing.xs,
    bottom: t.spacing.xs,
    left: t.spacing.xs,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.button,
  },
  optionHero: {
    borderRadius: t.radius.pill,
    minHeight: t.layout.chipHeight,
  },
  // Selected: a lifted tinted fill plus bold text, visible in both themes (not color alone).
  selected: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.button,
  },
  selectedHero: {
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.onHero,
  },
  selectedText: { fontWeight: t.type.bodyStrong.fontWeight },
}));
