import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Stepper } from '@/components';
import { formatCount } from '@/lib/format';
import { makeStyles } from '@/theme';

type QuantityStepProps = {
  value: number;
  max: number;
  leftover: number | null;
  onChange: (value: number) => void;
  error?: string;
};

export function QuantityStep({ value, max, leftover, onChange, error }: QuantityStepProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const all = leftover !== null && leftover > 0;
  const zero = leftover === 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.stepper}>
        <Stepper
          large={{ unit: t('createListing.unit') }}
          label={t('createListing.step2')}
          value={value}
          min={1}
          max={max}
          onChange={onChange}
          testID="listing-quantity"
        />
      </View>
      {all && leftover !== null ? (
        <Button
          label={t('createListing.allLeftover', {
            value: formatCount(leftover, i18n.language),
          })}
          variant="secondary"
          size="compact"
          onPress={() => onChange(max)}
          disabled={value >= max}
          testID="listing-all-leftover"
        />
      ) : null}
      <AppText variant="labelSm" color="textMuted">
        {all
          ? t('createListing.maxToday', { count: max })
          : zero
            ? t('createListing.zeroLeftoverHint')
            : t('createListing.noLogHint')}
      </AppText>
      {error ? (
        <AppText variant="labelSm" color="danger" role="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md, alignItems: 'flex-start' },
  stepper: { alignSelf: 'stretch', alignItems: 'center' },
}));
