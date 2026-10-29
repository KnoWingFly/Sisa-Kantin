import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { discountPercent, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

type PriceTagProps = { normalPrice: number; discountPrice: number; large?: boolean };

export function PriceTag({ normalPrice, discountPrice, large = false }: PriceTagProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const percent = discountPercent(normalPrice, discountPrice);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t('listings.priceA11y', {
        price: formatRupiah(discountPrice),
        normal: formatRupiah(normalPrice),
      })}
    >
      <Text style={[styles.price, large && styles.priceLarge]}>{formatRupiah(discountPrice)}</Text>
      <Text style={styles.normal}>{formatRupiah(normalPrice)}</Text>
      {percent > 0 ? (
        <Text style={styles.badge}>{t('listings.savePercent', { percent })}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
  price: { ...t.type.title3, color: t.colors.primary },
  priceLarge: { fontSize: 24, lineHeight: 30 },
  normal: { ...t.type.body, color: t.colors.textMuted, textDecorationLine: 'line-through' },
  badge: {
    ...t.type.caption,
    fontWeight: '700',
    color: t.colors.accent,
    backgroundColor: t.colors.accentSoft,
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
}));
