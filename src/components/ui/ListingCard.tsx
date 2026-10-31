import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { discountPercent, formatRupiah } from '@/lib/format';
import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Badge } from './Badge';
import { ConsumeByChip } from './ConsumeByChip';
import { CountdownPill } from './CountdownPill';
import { Icon } from './Icon';
import { PhotoThumb } from './PhotoThumb';
import { PressableScale } from './PressableScale';
import { PriceTag } from './PriceTag';
import { StatusChip } from './StatusChip';

export type ListingCardProps = {
  title: string;
  canteenName: string;
  location?: string | null;
  photoPath: string | null | undefined;
  category?: string | null;
  normalPrice: number;
  discountPrice: number;
  /** ISO deadline for the countdown pill. Omit to hide the pill (previews). */
  deadline?: string;
  /** ISO "Habiskan sebelum" time (the canteen's own limit); omit to hide the chip. */
  consumeBy?: string;
  available: number;
  /** Opens the detail screen; omit for a non-interactive preview. */
  onPress?: () => void;
  testID?: string;
};

/**
 * Presentational photo-first card (DESIGN.md section 11): photo 16:10 with the -N% badge top-left and
 * the countdown top-right, a stock chip, canteen and location, price and a round cart button.
 * Data and navigation stay in the caller.
 */
export function ListingCard({
  title,
  canteenName,
  location,
  photoPath,
  category,
  normalPrice,
  discountPrice,
  deadline,
  consumeBy,
  available,
  onPress,
  testID,
}: ListingCardProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const percent = discountPercent(normalPrice, discountPrice);
  const soldOut = available <= 0;
  const stockText = soldOut ? t('listings.soldOut') : t('listings.stockLeft', { count: available });
  const where = location ? `${canteenName} · ${location}` : canteenName;
  const a11y = `${title}. ${where}. ${t('listings.priceA11y', {
    price: formatRupiah(discountPrice),
    normal: formatRupiah(normalPrice),
  })}. ${stockText}.`;
  const body = (
    <>
      <View>
        <PhotoThumb
          path={photoPath}
          label={title}
          category={category}
          variant="card"
          style={styles.photo}
        />
        {percent > 0 ? (
          <View style={styles.discount}>
            <Badge label={t('listings.discountBadge', { percent })} tone="discount" solid />
          </View>
        ) : null}
        {deadline ? (
          <View style={styles.countdown}>
            <CountdownPill deadline={deadline} overlay />
          </View>
        ) : null}
      </View>
      <View style={styles.titleRow}>
        <View style={styles.shrink}>
          <AppText variant="titleMd" numberOfLines={1}>
            {title}
          </AppText>
          <View style={styles.row}>
            <Icon name="store" size="sm" color="textMuted" />
            <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {where}
            </AppText>
          </View>
        </View>
        <StatusChip label={stockText} tone={soldOut ? 'neutral' : 'urgency'} />
      </View>
      {consumeBy ? <ConsumeByChip iso={consumeBy} /> : null}
      <View style={styles.priceRow}>
        <View style={styles.shrink}>
          <PriceTag normalPrice={normalPrice} discountPrice={discountPrice} hideBadge />
        </View>
        <View style={styles.cart}>
          <Icon name="shopping-cart" size="lg" color="onPrimary" />
        </View>
      </View>
    </>
  );
  if (!onPress) {
    return (
      <View style={[styles.card, soldOut ? styles.soldOut : null]} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      containerStyle={styles.flex}
      accessibilityRole="link"
      accessibilityLabel={a11y}
      accessibilityHint={t('common.viewDetail')}
      onPress={onPress}
      style={[styles.card, soldOut ? styles.soldOut : null]}
      testID={testID}
    >
      {body}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  photo: { borderRadius: t.radius.lg },
  // Sold out: the whole card is muted (the "Habis" chip still says why).
  soldOut: { opacity: t.opacity.disabled, backgroundColor: t.colors.surfaceAlt },
  discount: {
    position: 'absolute',
    top: t.spacing.sm + t.spacing.xs / 2,
    left: t.spacing.sm + t.spacing.xs / 2,
  },
  countdown: {
    position: 'absolute',
    top: t.spacing.sm + t.spacing.xs / 2,
    right: t.spacing.sm + t.spacing.xs / 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  shrink: { flexShrink: 1, minWidth: 0 },
  cart: {
    width: t.layout.cartButton,
    height: t.layout.cartButton,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primary,
  },
}));
