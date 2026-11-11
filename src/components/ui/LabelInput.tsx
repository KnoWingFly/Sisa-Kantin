import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TextInput,
  View,
  type LayoutChangeEvent,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { easeOut, useMotionEnabled } from './useMotion';

type LabelInputProps = Omit<
  TextInputProps,
  'style' | 'secureTextEntry' | 'placeholderTextColor'
> & {
  /** Already-translated label. It rests as the placeholder, then lifts onto the top edge. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Password field: masks the value and shows the eye toggle. */
  secure?: boolean;
  /** Already-translated error, shown under the field; the outline turns danger. */
  error?: string;
  /** Already-translated helper, shown when there is no error. */
  helper?: string;
  disabled?: boolean;
  ref?: Ref<TextInputInstance>;
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * Floating-label field in the shape of `docs/reference/LabelInput.reference.tsx`.
 *
 * The label is the placeholder until focus or a value lifts it onto the top edge. The lift is one
 * timed move, the outline darkens in place, and the top edge parts from the label's middle outward
 * as the two halves retract. On focus a small hop runs along the label's letters (staggered per
 * character). Reduced motion settles every state instantly.
 */
export function LabelInput({
  label,
  value,
  onChangeText,
  secure = false,
  error,
  helper,
  placeholder,
  disabled = false,
  ref,
  onFocus,
  onBlur,
  autoCapitalize = 'none',
  autoCorrect = false,
  testID,
  ...inputProps
}: LabelInputProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const describedId = useId();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const [width, setWidth] = useState(0);
  const [labelWidth, setLabelWidth] = useState(0);

  const height = theme.layout.labelInputHeight;
  const stroke = theme.layout.hairline;
  const radius = theme.radius.card;
  const inset = stroke / 2;
  const arc = radius - inset;
  const labelX = Math.max(
    theme.layout.labelInputMinLabelX,
    radius + theme.layout.labelInputCornerPad,
  );
  const notchPad = theme.layout.labelInputNotchPad;
  const lineHeight = theme.type.bodyMedium.lineHeight;
  const labelTop = (height - lineHeight) / 2;

  const lifted = focused || value.length > 0;
  const lift = useSharedValue(lifted ? 1 : 0);

  useEffect(() => {
    lift.set(
      motionEnabled
        ? withTiming(lifted ? 1 : 0, { duration: theme.motion.base, easing: easeOut })
        : lifted
          ? 1
          : 0,
    );
  }, [lift, lifted, motionEnabled, theme.motion.base]);

  const setInputRef = (node: TextInputInstance | null) => {
    inputRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const onBoxLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && Math.abs(next - width) > 1) setWidth(next);
  };

  const onLabelLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && Math.abs(next - labelWidth) > 1) setLabelWidth(next);
  };

  // The notch is the lifted label's own width plus a little air, measured after layout.
  const measured = width > 0 && labelWidth > 0;
  const gapStart = measured ? Math.max(radius * 0.6, labelX - notchPad) : width / 2;
  const gapEnd = measured
    ? Math.min(width - radius - stroke, labelX + labelWidth * theme.motion.labelScale + notchPad)
    : width / 2;
  const gapMid = (gapStart + gapEnd) / 2;
  const leftRest = gapMid - radius;
  const rightRest = width - radius - gapMid;
  const leftLifted = Math.max(0, gapStart - radius);
  const rightLifted = Math.max(0, width - radius - gapEnd);

  const labelLiftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -(height / 2) * lift.get() }],
  }));
  const labelScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - theme.motion.labelScale) * lift.get() }],
  }));

  // The top edge is two halves; the inner ends retract outward from the middle.
  const leftLineStyle = useAnimatedStyle(() => ({
    width: leftRest + (leftLifted - leftRest) * lift.get(),
  }));
  const rightLineStyle = useAnimatedStyle(() => ({
    width: rightRest + (rightLifted - rightRest) * lift.get(),
  }));

  // The ink darkens in place instead of the outline being redrawn: the lifted color fades in
  // over the same path, so only opacity animates.
  const restColor = error ? theme.colors.danger : theme.colors.borderInput;
  const liftedColor = error ? theme.colors.danger : theme.colors.primaryBright;
  const inkStyle = useAnimatedStyle(() => ({ opacity: lift.get() }));
  const liftedOutlineProps = useAnimatedProps(() => ({ opacity: lift.get() }));

  const labelColor: keyof ColorTokens = error
    ? 'danger'
    : focused
      ? 'primaryText'
      : value.length > 0
        ? 'textMuted'
        : 'placeholder';

  const outline = width
    ? [
        `M${radius},${inset}`,
        `A${arc},${arc} 0 0 0 ${inset},${radius}`,
        `L${inset},${height - radius}`,
        `A${arc},${arc} 0 0 0 ${radius},${height - inset}`,
        `L${width - radius},${height - inset}`,
        `A${arc},${arc} 0 0 0 ${width - inset},${height - radius}`,
        `L${width - inset},${radius}`,
        `A${arc},${arc} 0 0 0 ${width - radius},${inset}`,
      ].join(' ')
    : '';

  return (
    <View style={styles.container}>
      <View style={styles.box} onLayout={onBoxLayout}>
        <TextInput
          {...inputProps}
          ref={setInputRef}
          accessibilityLabel={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? describedId : undefined}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          editable={!disabled}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          onChangeText={onChangeText}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          placeholder={lifted ? placeholder : ''}
          placeholderTextColor={theme.colors.placeholder}
          secureTextEntry={secure && !shown}
          selectionColor={theme.colors.primaryBright}
          style={[
            styles.input,
            { paddingLeft: labelX },
            secure ? styles.inputWithEye : null,
            disabled ? styles.inputDisabled : null,
          ]}
          testID={testID}
          value={value}
        />

        {width > 0 ? (
          <>
            <Svg height={height} pointerEvents="none" style={styles.outline} width={width}>
              <Path d={outline} fill="none" stroke={restColor} strokeWidth={stroke} />
              <AnimatedPath
                animatedProps={liftedOutlineProps}
                d={outline}
                fill="none"
                stroke={liftedColor}
                strokeWidth={stroke}
              />
            </Svg>
            <Animated.View
              pointerEvents="none"
              style={[styles.topLine, { left: radius, backgroundColor: restColor }, leftLineStyle]}
            >
              <Animated.View
                style={[styles.topLineInk, { backgroundColor: liftedColor }, inkStyle]}
              />
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.topLine,
                { right: radius, backgroundColor: restColor },
                rightLineStyle,
              ]}
            >
              <Animated.View
                style={[styles.topLineInk, { backgroundColor: liftedColor }, inkStyle]}
              />
            </Animated.View>
          </>
        ) : null}

        <Animated.View
          aria-hidden
          pointerEvents="none"
          style={[styles.label, { left: labelX, top: labelTop }, labelLiftStyle]}
        >
          <Animated.View style={[styles.labelScale, labelScaleStyle]}>
            <View onLayout={onLabelLayout} style={styles.labelRow}>
              {/* The per-letter views exist only while the focus hop runs; at rest one text node
                  keeps mode switches cheap on slower phones. */}
              {focused && motionEnabled ? (
                [...label].map((char, index) => (
                  <HopLetter
                    char={char}
                    color={labelColor}
                    index={index}
                    key={`${char}-${index}`}
                  />
                ))
              ) : (
                <AppText color={labelColor} variant="bodyMedium">
                  {label}
                </AppText>
              )}
            </View>
          </Animated.View>
        </Animated.View>

        {secure ? (
          <View style={styles.eye}>
            <IconButton
              accessibilityLabel={shown ? t('common.hidePassword') : t('common.showPassword')}
              icon={shown ? 'eye-off' : 'eye'}
              onPress={() => {
                setShown((current) => !current);
                // The eye toggles what is typed; it must never take focus from the field.
                inputRef.current?.focus();
              }}
              testID={testID ? `${testID}-toggle` : undefined}
            />
          </View>
        ) : null}
      </View>

      {error ? (
        <AppText
          accessibilityLiveRegion="polite"
          color="danger"
          nativeID={describedId}
          role="alert"
          variant="labelSm"
        >
          {error}
        </AppText>
      ) : helper ? (
        <AppText color="textMuted" nativeID={describedId} variant="labelSm">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

/** One label character: a small hop runs along the label when the field takes focus. */
function HopLetter({
  char,
  color,
  index,
}: {
  char: string;
  color: keyof ColorTokens;
  index: number;
}) {
  const theme = useTheme();
  const hop = useSharedValue(0);

  // Mounted only while the field is focused, so one mount equals one hop.
  useEffect(() => {
    hop.set(
      withDelay(
        index * theme.motion.labelHopStaggerMs,
        withSequence(
          withTiming(1, { duration: theme.motion.labelHopMs, easing: easeOut }),
          withTiming(0, { duration: theme.motion.labelHopMs, easing: easeOut }),
        ),
      ),
    );
  }, [hop, index, theme.motion.labelHopMs, theme.motion.labelHopStaggerMs]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -hop.get() * theme.motion.labelHopPx }],
  }));
  return (
    <Animated.View style={animatedStyle}>
      <AppText color={color} variant="bodyMedium">
        {char}
      </AppText>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.spacing.xs },
  box: {
    position: 'relative',
    width: '100%',
    height: t.layout.labelInputHeight,
  },
  input: {
    ...t.type.bodyMedium,
    width: '100%',
    height: t.layout.labelInputHeight,
    paddingVertical: 0,
    paddingRight: t.spacing.lgx,
    borderRadius: t.radius.card,
    backgroundColor: t.scheme === 'dark' ? t.colors.surfaceAlt : t.colors.surface,
    color: t.colors.text,
  },
  inputWithEye: { paddingRight: t.layout.minTouchTarget + t.spacing.sm },
  inputDisabled: { backgroundColor: t.colors.disabledBg, color: t.colors.disabledText },
  outline: { position: 'absolute', top: 0, left: 0 },
  topLine: {
    position: 'absolute',
    top: 0,
    height: t.layout.hairline,
  },
  topLineInk: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  label: { position: 'absolute', maxWidth: '100%' },
  labelRow: { flexDirection: 'row', alignItems: 'center' },
  // Scale from the left edge, so the measured width used for the notch still matches the label.
  labelScale: { transformOrigin: 'left center' },
  eye: {
    position: 'absolute',
    right: t.spacing.xs,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
}));
