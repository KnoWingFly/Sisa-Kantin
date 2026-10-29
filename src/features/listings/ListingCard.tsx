import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SimulatedBadge } from '@/components/SimulatedBadge';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { Listing } from './api';
import { CountdownText } from './CountdownText';
import { PriceTag } from './PriceTag';

export function ListingCard({ listing }: { listing: Listing }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const soldOut = listing.quantity_available <= 0;
  const stockText = soldOut
    ? t('listings.soldOut')
    : t('listings.stockLeft', { count: listing.quantity_available });
  const a11yLabel = [
    t('listings.cardA11y', {
      title: listing.title,
      canteen: listing.canteen_name,
      price: t('listings.priceA11y', {
        price: formatRupiah(listing.discount_price),
        normal: formatRupiah(listing.normal_price),
      }),
      stock: stockText,
      time: t('listings.pickupBefore', {
        time: formatDateTime(listing.pickup_deadline, i18n.language),
      }),
    }),
    listing.is_simulated ? t('common.simulatedBadge') : null,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      onPress={() => router.push({ pathname: '/student/listing/[id]', params: { id: listing.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      testID={`listing-card-${listing.id}`}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {listing.title}
        </Text>
        {listing.is_simulated ? <SimulatedBadge /> : null}
      </View>
      <Text style={styles.canteen}>{listing.canteen_name}</Text>
      <PriceTag normalPrice={listing.normal_price} discountPrice={listing.discount_price} />
      <View style={styles.footer}>
        <Text style={[styles.stock, soldOut && styles.soldOut]}>{stockText}</Text>
        <CountdownText deadline={listing.pickup_deadline} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  title: { ...t.type.title3, color: t.colors.text, flexShrink: 1 },
  canteen: { ...t.type.caption, color: t.colors.textMuted },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  stock: { ...t.type.label, color: t.colors.text },
  soldOut: { color: t.colors.danger },
}));
