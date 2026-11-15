import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type WithSpringConfig,
} from 'react-native-reanimated';

import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { Icon, type IconName } from './Icon';
import { easeOut, useMotionEnabled } from './useMotion';

export type JellyRadioSize = 'sm' | 'md' | 'lg';

export type JellyRadioOption<T extends string = string> = {
  value: T;
  label: string;
  /** Decorative glyph before the label. */
  icon?: IconName;
  /** Screen-reader name when the visible label is too short (e.g. a discount percent). */
  accessibilityLabel?: string;
  disabled?: boolean;
  testID?: string;
};

export type JellyRadioProps<T extends string = string> = {
  /** Accessible name of the group. */
  label: string;
  options: readonly JellyRadioOption<T>[];
  /** The chosen value; `null` leaves every chip at rest (filter chips that can be cleared). */
  value: T | null;
  onChange: (value: T) => void;
  /** Pressing the chosen chip again calls this (filter chips that toggle off). */
  onDeselect?: () => void;
  disabled?: boolean;
  /** Chip height: sm 28, md 36, lg 44 (touch-first). Default md. */
  size?: JellyRadioSize;
  /** 'hero' sits on the gradient: translucent chip, white chosen pill and navy label. */
  tone?: 'default' | 'hero';
  /** Lay the chips on several rows when they do not fit. Default one row. */
  wrap?: boolean;
  /** Rest spacing between chips in px (default 8). */
  gap?: number;
  /** Reserve space above and below for the swollen chip (default true). */
  room?: boolean;
  /** An action rendered after the chips in the same wrapping row (never a radio). */
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Palette = {
  chip: string;
  active: string;
  text: string;
  activeText: string;
  icon: keyof ColorTokens;
  activeIcon: keyof ColorTokens;
};

type ChipProps<T extends string> = {
  option: JellyRadioOption<T>;
  selected: boolean;
  disabled: boolean;
  height: number;
  paddingHorizontal: number;
  textStyle: TextStyle;
  palette: Palette;
  xTarget: number;
  scaleTarget: number;
  distance: number;
  /** False until every chip has a measured width; the first real target then snaps, not springs. */
  ready: boolean;
  onPress: () => void;
  onMeasure: (value: T, width: number) => void;
};

function springConfig(stiffness: number, mass: number, bounce: number): WithSpringConfig {
  return {
    stiffness,
    mass,
    damping: 2 * Math.sqrt(stiffness * mass) * (1 - bounce),
  };
}

function JellyChip<T extends string>({
  option,
  selected,
  disabled,
  height,
  paddingHorizontal,
  textStyle,
  palette,
  xTarget,
  scaleTarget,
  distance,
  ready,
  onPress,
  onMeasure,
}: ChipProps<T>) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const jelly = theme.motion.jellyRadio;

  const x = useSharedValue(xTarget);
  const sx = useSharedValue(scaleTarget);
  const sy = useSharedValue(scaleTarget);
  const glow = useSharedValue(selected ? 1 : 0);
  const mounted = useRef(false);

  const k = jelly.stiffness * (1 - 0.12 * Math.min(distance, 3));
  const push = useMemo(() => springConfig(k, jelly.mass, jelly.bounce), [jelly.bounce, jelly.mass, k]);
  const wide = useMemo(
    () =>
      springConfig(
        k * (1 + 0.24 * jelly.jelly),
        jelly.mass - 0.1 * jelly.jelly,
        Math.min(0.85, jelly.bounce + 0.3 * jelly.jelly),
      ),
    [jelly.bounce, jelly.jelly, jelly.mass, k],
  );
  const tall = useMemo(
    () =>
      springConfig(
        k * (1 - 0.14 * jelly.jelly),
        jelly.mass + 0.05 * jelly.jelly,
        jelly.bounce,
      ),
    [jelly.bounce, jelly.jelly, jelly.mass, k],
  );
  const delay = (distance * jelly.staggerMs) / 1000;

  useEffect(() => {
    // Snap while the widths are unknown and on the first complete measurement: otherwise the group
    // would visibly slide out of a zero-width layout when the screen opens.
    if (!motionEnabled || !ready || !mounted.current) {
      x.set(xTarget);
      sx.set(scaleTarget);
      sy.set(scaleTarget);
      mounted.current = ready;
      return;
    }
    x.set(withDelay(delay, withSpring(xTarget, push)));
    sx.set(withDelay(delay, withSpring(scaleTarget, wide)));
    sy.set(withDelay(delay, withSpring(scaleTarget, tall)));
  }, [delay, motionEnabled, push, ready, scaleTarget, sx, sy, tall, wide, x, xTarget]);

  useEffect(() => {
    const next = selected ? 1 : 0;
    if (!motionEnabled) {
      glow.set(next);
      return;
    }
    glow.set(withTiming(next, { duration: jelly.colorMs, easing: easeOut }));
  }, [glow, jelly.colorMs, motionEnabled, selected]);

  const transformStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { scaleX: sx.get() }, { scaleY: sy.get() }],
  }));
  const surfaceStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(glow.get(), [0, 1], [palette.chip, palette.active]),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(glow.get(), [0, 1], [palette.text, palette.activeText]),
  }));

  return (
    <Animated.View
      onLayout={(event) => onMeasure(option.value, event.nativeEvent.layout.width)}
      style={[
        styles.chip,
        { height, paddingHorizontal },
        surfaceStyle,
        transformStyle,
        disabled ? styles.disabled : null,
      ]}
    >
      <View pointerEvents="none" style={styles.content}>
        {option.icon ? (
          <Icon
            name={option.icon}
            size="sm"
            color={selected ? palette.activeIcon : palette.icon}
          />
        ) : null}
        <Animated.Text numberOfLines={1} style={[textStyle, labelStyle]}>
          {option.label}
        </Animated.Text>
      </View>
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={option.accessibilityLabel ?? option.label}
        accessibilityState={{ checked: selected, disabled }}
        disabled={disabled}
        hitSlop={theme.spacing.xs}
        onPress={onPress}
        style={[StyleSheet.absoluteFill, styles.pressable]}
        testID={option.testID}
      />
    </Animated.View>
  );
}

/**
 * Plain translated slot for the `trailing` action so it keeps the same gap as the chips without
 * being a radio itself.
 */
function JellySlot({
  xTarget,
  ready,
  onMeasure,
  children,
}: {
  xTarget: number;
  ready: boolean;
  onMeasure: (width: number) => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const jelly = theme.motion.jellyRadio;
  const x = useSharedValue(xTarget);
  const mounted = useRef(false);
  const push = useMemo(
    () => springConfig(jelly.stiffness, jelly.mass, jelly.bounce),
    [jelly.bounce, jelly.mass, jelly.stiffness],
  );

  useEffect(() => {
    if (!motionEnabled || !ready || !mounted.current) {
      x.set(xTarget);
      mounted.current = ready;
      return;
    }
    x.set(withSpring(xTarget, push));
  }, [motionEnabled, push, ready, x, xTarget]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View
      onLayout={(event) => onMeasure(event.nativeEvent.layout.width)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Single-choice chip group with the React Bits JellyRadio motion, rebuilt for React Native:
 * the chosen chip swells wide before tall, its neighbours are shoved aside and shrink a little,
 * and the surface/label crossfade. Each chip is a radio for screen readers; the group is a
 * radiogroup. Reduced motion jumps straight to the final layout.
 */
export function JellyRadio<T extends string>({
  label,
  options,
  value,
  onChange,
  onDeselect,
  disabled = false,
  size = 'md',
  tone = 'default',
  wrap = false,
  gap,
  room = true,
  trailing,
  style,
  testID,
}: JellyRadioProps<T>) {
  const styles = useStyles();
  const theme = useTheme();
  const jelly = theme.motion.jellyRadio;
  const gapPx = gap ?? theme.spacing.sm;
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const [containerWidth, setContainerWidth] = useState(0);
  const [trailingWidth, setTrailingWidth] = useState(0);

  const onMeasure = useCallback((optionValue: T, width: number) => {
    setMeasured((current) => {
      const previous = current[optionValue] ?? 0;
      if (Math.abs(previous - width) <= 0.5) return current;
      return { ...current, [optionValue]: width };
    });
  }, []);

  const selectedIndex = value === null ? -1 : options.findIndex((option) => option.value === value);
  const widths = options.map((option) => measured[option.value] ?? 0);
  const optionKey = options.map((option) => option.value).join('\u0000');

  // Which flex-wrap row each chip lands on, so a wrapped group only shoves its own row.
  const rowOf = useMemo(() => {
    if (!wrap || containerWidth <= 0) return null;
    const keys = optionKey.split('\u0000');
    const count = keys.length;
    const rows = new Array<number>(count).fill(0);
    let row = 0;
    let used = 0;
    for (let i = 0; i < count; i += 1) {
      const width = measured[keys[i] ?? ''] ?? 0;
      if (used > 0 && used + gapPx + width > containerWidth) {
        row += 1;
        used = width;
      } else {
        used += (used > 0 ? gapPx : 0) + width;
      }
      rows[i] = row;
    }
    return rows;
  }, [containerWidth, gapPx, measured, optionKey, wrap]);

  // Each chip's translate target, solved so both of its gaps stay exactly `gapPx` after the chosen
  // chip grows and every other chip shrinks. Working outwards from the chosen chip:
  //   right: t[i] = growth - shrink * (sum of widths in between) - shrink * w[i] / 2
  //   left:  t[i] = -growth + shrink * (sum of widths in between) + shrink * w[i] / 2
  // A wrapped group only moves the chips on the chosen chip's own row.
  const ready = options.every((option) => (measured[option.value] ?? 0) > 0);
  const shoveTargets = (() => {
    const targets = new Array<number>(options.length).fill(0);
    if (selectedIndex < 0) return targets;
    const growth = ((widths[selectedIndex] ?? 0) * jelly.swell) / 2;
    const shrink = jelly.shrink;
    const selectedRow = rowOf?.[selectedIndex] ?? 0;
    const inRow = (index: number) => rowOf === null || rowOf[index] === selectedRow;
    let walked = 0;
    for (let index = selectedIndex + 1; index < options.length && inRow(index); index += 1) {
      const width = widths[index] ?? 0;
      targets[index] = growth - walked - (width * shrink) / 2;
      walked += width * shrink;
    }
    walked = 0;
    for (let index = selectedIndex - 1; index >= 0 && inRow(index); index -= 1) {
      const width = widths[index] ?? 0;
      targets[index] = -growth + walked + (width * shrink) / 2;
      walked += width * shrink;
    }
    return targets;
  })();

  // Only the chosen chip's own row reacts: another row keeps its rest size, so its gaps cannot
  // grow from a shrink it never needed to make room for.
  const scaleOf = (index: number) => {
    if (index === selectedIndex) return 1 + jelly.swell;
    if (selectedIndex < 0) return 1;
    if (rowOf !== null && rowOf[index] !== rowOf[selectedIndex]) return 1;
    return 1 - jelly.shrink;
  };

  // The trailing action is not a radio, but it must keep the same gap: it follows the translate of
  // the last chip plus the half that chip grows or loses on its own right edge. When wrapping puts
  // it on a row of its own, it stays put instead of sliding away from the row start.
  const lastIndex = options.length - 1;
  const lastScale = lastIndex < 0 ? 1 : scaleOf(lastIndex);
  const trailingRow = (() => {
    if (!wrap || containerWidth <= 0 || trailingWidth <= 0) return null;
    let row = 0;
    let used = 0;
    for (let index = 0; index < options.length; index += 1) {
      const width = widths[index] ?? 0;
      if (used > 0 && used + gapPx + width > containerWidth) {
        row += 1;
        used = width;
      } else {
        used += (used > 0 ? gapPx : 0) + width;
      }
    }
    if (used > 0 && used + gapPx + trailingWidth > containerWidth) row += 1;
    return row;
  })();
  const trailingTarget =
    lastIndex < 0 ||
    (rowOf !== null && trailingRow !== null && trailingRow !== rowOf[lastIndex])
      ? 0
      : (shoveTargets[lastIndex] ?? 0) + ((widths[lastIndex] ?? 0) * (lastScale - 1)) / 2;

  const height =
    size === 'sm'
      ? theme.layout.chipHeightSm
      : size === 'lg'
        ? theme.layout.minTouchTarget
        : theme.layout.chipHeight;
  const paddingHorizontal =
    size === 'sm' ? theme.spacing.md : size === 'lg' ? theme.spacing.lgx : theme.spacing.lg;
  const textStyle: TextStyle =
    size === 'sm' ? theme.type.labelSm : size === 'lg' ? theme.type.bodyMedium : theme.type.labelMd;
  // Room above and below so the swollen chip is never clipped by a scroll view.
  const verticalRoom = Math.ceil((height * jelly.swell) / 2) + theme.layout.hairline;

  const palette: Palette =
    tone === 'hero'
      ? {
          chip: theme.colors.scrim,
          active: theme.colors.onHero,
          text: theme.colors.onHero,
          activeText: theme.colors.navy,
          icon: 'onHeroMuted',
          activeIcon: 'navy',
        }
      : {
          chip: theme.colors.surfaceAlt,
          active: theme.colors.primary,
          text: theme.colors.text,
          activeText: theme.colors.onPrimary,
          icon: 'textMuted',
          activeIcon: 'onPrimary',
        };

  const onLayout = (event: LayoutChangeEvent) => {
    if (!wrap) return;
    const width = event.nativeEvent.layout.width;
    if (Math.abs(width - containerWidth) > 0.5) setContainerWidth(width);
  };

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={onLayout}
      style={[
        styles.group,
        wrap ? styles.wrap : styles.nowrap,
        { gap: gapPx },
        room ? { paddingVertical: verticalRoom } : null,
        style,
      ]}
      testID={testID}
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        const sameRow =
          rowOf === null || selectedIndex < 0 || rowOf[index] === rowOf[selectedIndex];
        const xTarget = shoveTargets[index] ?? 0;
        const scaleTarget = scaleOf(index);
        const distance = sameRow ? Math.abs(index - selectedIndex) : 0;
        return (
          <JellyChip
            key={option.value}
            option={option}
            selected={selected}
            disabled={disabled || Boolean(option.disabled)}
            height={height}
            paddingHorizontal={paddingHorizontal}
            textStyle={textStyle}
            palette={palette}
            xTarget={xTarget}
            scaleTarget={scaleTarget}
            distance={distance}
            ready={ready}
            onMeasure={onMeasure}
            onPress={() => {
              if (disabled || option.disabled) return;
              if (selected) {
                onDeselect?.();
                return;
              }
              onChange(option.value);
            }}
          />
        );
      })}
      {trailing ? (
        <JellySlot xTarget={trailingTarget} ready={ready} onMeasure={setTrailingWidth}>
          {trailing}
        </JellySlot>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  group: { flexDirection: 'row', alignItems: 'center' },
  nowrap: { flexWrap: 'nowrap' },
  wrap: { flexWrap: 'wrap' },
  chip: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
  },
  pressable: { borderRadius: t.radius.pill },
  content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  disabled: { opacity: t.opacity.faint },
}));
