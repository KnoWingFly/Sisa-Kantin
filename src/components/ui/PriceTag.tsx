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
  /** Hide the "Hemat X%" badge (e.g. when the photo already shows the discount). */
  hideBadge?: boolean;
};

/** Bold discount price, struck-through normal price and a "Hemat X%" badge. Integer IDR. */
export function PriceTag({
  normalPrice,
  discountPrice,
  size = 'normal',
  hideBadge = false,
}: PriceTagProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const percent = discountPercent(normalPrice, discountPrice);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t('listings.priceA11y', {
        price: formatRupiah(discountPrice),
        normal: formatRupiah(normalPrice),
      })}
      testID="price-tag"
    >
      <AppText variant={size === 'large' ? 'display' : 'title2'} style={styles.tabular}>
        {formatRupiah(discountPrice)}
      </AppText>
      <AppText color="textMuted" style={[styles.tabular, styles.strike]}>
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
  strike: { textDecorationLine: 'line-through' },
}));
