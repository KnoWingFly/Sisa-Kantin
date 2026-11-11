import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { discountPercent, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Badge } from './Badge';

type PriceTagProps = {
  normalPrice: number;
  discountPrice: number;
  size?: 'normal' | 'large';
  /** Hide the "Hemat X%" badge (the photo or a SavingsCallout already shows the discount). */
  hideBadge?: boolean;
  /** Price over the struck normal price, for the hanging detail tag (default: one row). */
  stacked?: boolean;
};

/** Struck-through normal price and bold discount price (integer IDR, tabular numbers). */
export function PriceTag({
  normalPrice,
  discountPrice,
  size = 'normal',
  hideBadge = false,
  stacked = false,
}: PriceTagProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const percent = discountPercent(normalPrice, discountPrice);
  return (
    <View
      style={[styles.row, stacked ? styles.stacked : null]}
      accessible
      accessibilityLabel={t('listings.priceA11y', {
        price: formatRupiah(discountPrice),
        normal: formatRupiah(normalPrice),
      })}
      testID="price-tag"
    >
      <AppText variant={size === 'large' ? 'metricLg' : 'titleLg'} style={styles.tabular}>
        {formatRupiah(discountPrice)}
      </AppText>
      <AppText color="textMuted" variant="body" style={[styles.tabular, styles.strike]}>
        {formatRupiah(normalPrice)}
      </AppText>
      {percent > 0 && !hideBadge ? (
        <Badge label={t('listings.savePercent', { percent })} tone="discount" testID="price-save" />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', rowGap: 0, columnGap: 0 },
  strike: { textDecorationLine: 'line-through' },
}));
