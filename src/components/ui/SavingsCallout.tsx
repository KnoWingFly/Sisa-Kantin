import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { discountPercent, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

type SavingsCalloutProps = {
  normalPrice: number;
  discountPrice: number;
  /** Portions; the amount shown is the saving for all of them (default 1). */
  quantity?: number;
  testID?: string;
};

/** Discount strip "Hemat Rp X (Y%)" in the discount (orange) tone, as on the Stitch detail screen. Renders nothing without a saving. */
export function SavingsCallout({ normalPrice, discountPrice, quantity = 1, testID }: SavingsCalloutProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const percent = discountPercent(normalPrice, discountPrice);
  if (percent <= 0) return null;
  return (
    <View style={styles.box} accessible testID={testID ?? 'savings-callout'}>
      <Icon name="flame" size="md" color="urgency" />
      <AppText variant="labelMd" color="urgency" style={styles.text}>
        {t('common.savings', {
          amount: formatRupiah((normalPrice - discountPrice) * quantity),
          percent,
        })}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.urgencySoft,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.urgencyBorder,
  },
  text: { flexShrink: 1 },
}));
