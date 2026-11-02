import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

type StepperProps = {
  /** What is being counted, e.g. "Porsi"; used in the button names. */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  /** Button names; default "Kurangi/Tambah {label}". */
  decreaseLabel?: string;
  increaseLabel?: string;
  /** Screen-reader text for the value, e.g. "2 porsi". */
  valueLabel?: string;
  /** testID for the value; default `${testID}-value`. */
  valueTestID?: string;
  /**
   * Compact field style (canteen daily log): a tinted rounded box with this caption on the left
   * and 36px buttons; the value is smaller.
   */
  fieldLabel?: string;
  /** Large variant (create offer): 56px buttons and a big value with this unit text. */
  large?: { unit: string; hint?: string };
  testID?: string;
};

/** Light ghost -/+ buttons with the value between; tap the number to type it (clamped to min and max). */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  disabled = false,
  decreaseLabel,
  increaseLabel,
  valueLabel,
  valueTestID,
  fieldLabel,
  large,
  testID,
}: StepperProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const canDec = !disabled && value > min;
  const canInc = !disabled && value < max;

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  // What the +/- buttons start from: the number being typed (if any), else the committed value.
  function current(): number {
    if (!focused) return value;
    const parsed = Number.parseInt(draft, 10);
    return Number.isFinite(parsed) ? clamp(parsed) : value;
  }

  function step(delta: number) {
    const next = clamp(current() + delta);
    if (focused) setDraft(String(next));
    onChange(next);
  }

  function onType(text: string) {
    const clean = text.replace(/[^0-9]/g, '').slice(0, 6);
    const parsed = Number.parseInt(clean, 10);
    if (!Number.isFinite(parsed)) {
      setDraft(clean);
      return;
    }
    // Never show a number above the max: cap it as it is typed.
    const capped = Math.min(max, parsed);
    setDraft(capped === parsed ? clean : String(capped));
    // Apply live when in range so the buttons and the rest of the form never lag behind the box.
    if (capped >= min) onChange(capped);
  }

  function commit() {
    const parsed = Number.parseInt(draft, 10);
    setFocused(false);
    if (Number.isFinite(parsed)) onChange(clamp(parsed));
  }

  const controls = (
    <>
      <PressableScale
        containerStyle={[
          styles.buttonWrap,
          fieldLabel ? styles.buttonFieldWrap : null,
          large ? styles.buttonLargeWrap : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel ?? t('common.decrease', { label })}
        accessibilityState={{ disabled: !canDec }}
        disabled={!canDec}
        onPress={() => step(-1)}
        style={[
          styles.button,
          fieldLabel ? styles.buttonField : null,
          large ? styles.buttonLarge : null,
          !canDec ? styles.off : null,
        ]}
        testID={testID ? `${testID}-dec` : undefined}
      >
        <Icon name="minus" color="primaryText" />
      </PressableScale>
      <View style={styles.valueLine}>
        <TextInput
          value={focused ? draft : String(value)}
          onFocus={() => {
            setDraft(String(value));
            setFocused(true);
          }}
          onChangeText={onType}
          onBlur={commit}
          onSubmitEditing={commit}
          editable={!disabled}
          inputMode="numeric"
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel={valueLabel ?? label}
          accessibilityHint={t('common.stepperEdit', { label })}
          style={[
            styles.input,
            large ? styles.inputLarge : fieldLabel ? styles.inputField : null,
            focused ? styles.inputFocused : null,
          ]}
          testID={valueTestID ?? (testID ? `${testID}-value` : undefined)}
        />
        {large ? (
          <AppText variant="titleMd" color="textMuted">
            {large.unit}
          </AppText>
        ) : null}
      </View>
      <PressableScale
        containerStyle={[
          styles.buttonWrap,
          fieldLabel ? styles.buttonFieldWrap : null,
          large ? styles.buttonLargeWrap : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={increaseLabel ?? t('common.increase', { label })}
        accessibilityState={{ disabled: !canInc }}
        disabled={!canInc}
        onPress={() => step(1)}
        style={[
          styles.button,
          fieldLabel ? styles.buttonField : null,
          large ? styles.buttonLarge : null,
          !canInc ? styles.off : null,
        ]}
        testID={testID ? `${testID}-inc` : undefined}
      >
        <Icon name="plus" color="primaryText" />
      </PressableScale>
    </>
  );

  // Field variant: the caption sits on its own line above the controls, so it is never cut off.
  if (fieldLabel) {
    return (
      <View style={styles.field} accessibilityLabel={label} testID={testID}>
        <AppText variant="labelSm" color="textMuted" style={styles.fieldLabel}>
          {fieldLabel}
        </AppText>
        <View style={[styles.row, styles.fieldRow]}>{controls}</View>
      </View>
    );
  }

  return (
    <View
      style={[styles.row, large ? styles.largeRow : null]}
      accessibilityLabel={label}
      testID={testID}
    >
      {controls}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  buttonWrap: { width: t.layout.stepperButton, height: t.layout.stepperButton, flexShrink: 0 },
  buttonFieldWrap: { width: t.layout.stepperButtonSm, height: t.layout.stepperButtonSm },
  buttonLargeWrap: { width: t.layout.fabSize, height: t.layout.fabSize },
  button: {
    width: '100%',
    height: '100%',
    flexShrink: 0,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  field: {
    flex: 1,
    alignItems: 'center',
    minWidth: t.layout.statTileMin,
    gap: t.spacing.xs / 2,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  fieldLabel: { textAlign: 'center' },
  fieldRow: { width: '100%', justifyContent: 'space-between' },
  buttonField: {
    width: t.layout.stepperButtonSm,
    height: t.layout.stepperButtonSm,
    backgroundColor: t.colors.surface,
  },
  largeRow: { justifyContent: 'space-between' },
  buttonLarge: {
    width: t.layout.fabSize,
    height: t.layout.fabSize,
    borderRadius: t.radius.button,
  },
  valueLine: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: t.spacing.xs,
  },
  off: { opacity: t.opacity.faint },
  input: {
    ...t.type.titleLg,
    flex: 1,
    minWidth: 0,
    height: t.layout.minTouchTarget,
    textAlign: 'center',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
    borderRadius: t.radius.input,
    borderWidth: t.layout.fieldBorder,
    borderColor: 'transparent',
    padding: 0,
  },
  inputLarge: { ...t.type.metricXl },
  inputField: { ...t.type.titleMd },
  inputFocused: { borderColor: t.colors.primaryBright, backgroundColor: t.colors.surface },
}));
