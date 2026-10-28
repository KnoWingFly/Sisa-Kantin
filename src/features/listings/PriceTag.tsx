import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { discountPercent, formatRupiah } from '@/lib/format';
import { colors, radius, spacing, typography } from '@/theme';

type PriceTagProps = { normalPrice: number; discountPrice: number; large?: boolean };

export function PriceTag({ normalPrice, discountPrice, large = false }: PriceTagProps) {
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  price: { ...typography.heading, color: colors.primary },
  priceLarge: { fontSize: 24, lineHeight: 30 },
  normal: { ...typography.body, color: colors.textMuted, textDecorationLine: 'line-through' },
  badge: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.accent,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});
