import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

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
  testID?: string;
};

/** Large -/+ control with the value between. Buttons disable at the bounds. */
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
  testID,
}: StepperProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const canDec = !disabled && value > min;
  const canInc = !disabled && value < max;
  return (
    <View style={styles.row} accessibilityLabel={label} testID={testID}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={decreaseLabel ?? t('common.decrease', { label })}
        accessibilityState={{ disabled: !canDec }}
        disabled={!canDec}
        onPress={() => onChange(Math.max(min, value - 1))}
        style={[styles.button, !canDec ? styles.off : null]}
        testID={testID ? `${testID}-dec` : undefined}
      >
        <Icon name="minus" color="primary" />
      </PressableScale>
      <AppText
        variant="title2"
        style={styles.value}
        accessibilityLiveRegion="polite"
        accessibilityLabel={valueLabel}
        testID={valueTestID ?? (testID ? `${testID}-value` : undefined)}
      >
        {value}
      </AppText>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={increaseLabel ?? t('common.increase', { label })}
        accessibilityState={{ disabled: !canInc }}
        disabled={!canInc}
        onPress={() => onChange(Math.min(max, value + 1))}
        style={[styles.button, !canInc ? styles.off : null]}
        testID={testID ? `${testID}-inc` : undefined}
      >
        <Icon name="plus" color="primary" />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  button: {
    width: t.layout.buttonHeight,
    height: t.layout.buttonHeight,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  off: { opacity: t.opacity.faint },
  value: { minWidth: t.spacing.xxxl, textAlign: 'center', fontVariant: ['tabular-nums'] },
}));
