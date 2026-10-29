import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  CountdownPill,
  PhotoThumb,
  PressableScale,
  PriceTag,
  StockMeter,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { discountPercent, formatDateTime, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { Listing } from './api';

/**
 * Photo-first offer card (DESIGN.md section 11): the photo with the discount badge (top left)
 * and the countdown (bottom right), then canteen, title, price and remaining stock.
 */
export function ListingCard({ listing }: { listing: Listing }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const percent = discountPercent(listing.normal_price, listing.discount_price);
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
    <PressableScale
      containerStyle={styles.flex}
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      onPress={() => router.push({ pathname: '/student/listing/[id]', params: { id: listing.id } })}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
      testID={`listing-card-${listing.id}`}
    >
      <View>
        <PhotoThumb
          path={listing.photo_path}
          label={listing.title}
          category={listing.category}
          variant="card"
        />
        {percent > 0 ? (
          <View style={styles.discount}>
            <Badge label={t('listings.discountBadge', { percent })} tone="discount" solid />
          </View>
        ) : null}
        <View style={styles.countdown}>
          <CountdownPill deadline={listing.pickup_deadline} overlay />
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
            {listing.canteen_name}
          </AppText>
          {listing.is_simulated ? <SimulatedBadge /> : null}
        </View>
        <AppText variant="title3" numberOfLines={2}>
          {listing.title}
        </AppText>
        <PriceTag
          normalPrice={listing.normal_price}
          discountPrice={listing.discount_price}
          hideBadge
        />
        <StockMeter
          available={listing.quantity_available}
          total={listing.quantity_total}
          testID={`listing-stock-${listing.id}`}
        />
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    gap: t.spacing.md,
    padding: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  discount: { position: 'absolute', top: t.spacing.sm, left: t.spacing.sm },
  countdown: { position: 'absolute', right: t.spacing.sm, bottom: t.spacing.sm },
  body: { gap: t.spacing.sm, paddingHorizontal: t.spacing.sm, paddingBottom: t.spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  shrink: { flexShrink: 1 },
}));
