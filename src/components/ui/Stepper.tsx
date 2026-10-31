import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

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
  const [draft, setDraft] = useState<string | null>(null);
  const canDec = !disabled && value > min;
  const canInc = !disabled && value < max;

  function commit() {
    if (draft === null) return;
    const parsed = Number.parseInt(draft, 10);
    setDraft(null);
    if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
  }

  const controls = (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel ?? t('common.decrease', { label })}
        accessibilityState={{ disabled: !canDec }}
        disabled={!canDec}
        onPress={() => onChange(Math.max(min, value - 1))}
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
      {draft === null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={valueLabel ?? t('common.stepperEdit', { label })}
          accessibilityHint={t('common.stepperEdit', { label })}
          disabled={disabled}
          onPress={() => setDraft(String(value))}
          style={styles.valueBox}
        >
          <View style={styles.valueLine}>
            <AppText
              variant={large ? 'metricXl' : fieldLabel ? 'titleMd' : 'titleLg'}
              style={styles.value}
              accessibilityLiveRegion="polite"
              testID={valueTestID ?? (testID ? `${testID}-value` : undefined)}
            >
              {value}
            </AppText>
            {large ? (
              <AppText variant="titleMd" color="textMuted">
                {large.unit}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      ) : (
        <TextInput
          autoFocus
          value={draft}
          onChangeText={(text) => setDraft(text.replace(/[^0-9]/g, '').slice(0, 6))}
          onBlur={commit}
          onSubmitEditing={commit}
          inputMode="numeric"
          keyboardType="number-pad"
          accessibilityLabel={label}
          selectTextOnFocus
          style={[styles.input]}
          testID={testID ? `${testID}-input` : undefined}
        />
      )}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={increaseLabel ?? t('common.increase', { label })}
        accessibilityState={{ disabled: !canInc }}
        disabled={!canInc}
        onPress={() => onChange(Math.min(max, value + 1))}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  button: {
    width: t.layout.stepperButton,
    height: t.layout.stepperButton,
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
  fieldRow: { justifyContent: 'center' },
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
  valueLine: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs },
  off: { opacity: t.opacity.faint },
  valueBox: {
    minWidth: t.spacing.xxxl,
    minHeight: t.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  input: {
    ...t.type.titleLg,
    minWidth: t.spacing.huge,
    height: t.layout.minTouchTarget,
    textAlign: 'center',
    color: t.colors.text,
    borderRadius: t.radius.input,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.primaryBright,
    backgroundColor: t.colors.surface,
  },
}));
