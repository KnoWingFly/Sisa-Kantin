import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';

import { useNow } from '@/hooks/useNow';
import { countdown, discountPercent, formatRupiah, formatTime } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Badge } from './Badge';
import { countdownUrgency } from './CountdownPill';
import { Icon } from './Icon';
import { PhotoThumb } from './PhotoThumb';
import { PressableScale } from './PressableScale';
import { PriceTag } from './PriceTag';
import { TicketTear } from './TicketCard';

export type ListingCardProps = {
  title: string;
  canteenName: string;
  location?: string | null;
  photoPath: string | null | undefined;
  category?: string | null;
  normalPrice: number;
  discountPrice: number;
  /** ISO deadline for the countdown strip. Omit to show the stock strip without a timer. */
  deadline?: string;
  /** ISO "Habiskan sebelum" time (the canteen's own limit); omit to hide the line. */
  consumeBy?: string;
  available: number;
  /** Total portions the offer started with, for the honest "Sisa 3 dari 10". Defaults to `available`. */
  total?: number;
  /** Opens the detail screen; omit for a non-interactive preview. */
  onPress?: () => void;
  testID?: string;
  /** Screen-reader/test handle for the stock label (stable across stock changes). */
  stockTestID?: string;
};

/** At or below this stock, the strip and its label turn urgency-colored. */
const LOW_STOCK = 2;

/**
 * Presentational offer card (Pasar Pagi, direction "Tiket Pasar"). Data and navigation stay in
 * the caller. The photo is edge to edge, the deadline strip carries the live countdown and the
 * honest stock, and a dashed tear separates the item from the price stub.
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
  total,
  onPress,
  testID,
  stockTestID,
}: ListingCardProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const now = useNow(1000);
  const percent = discountPercent(normalPrice, discountPrice);
  const soldOut = available <= 0;
  const left = deadline ? countdown(deadline, now) : null;
  const urgency = left ? countdownUrgency(left) : 'normal';
  const expired = left?.expired ?? false;
  const unavailable = soldOut || expired;
  const lowStock = !soldOut && available <= LOW_STOCK;
  const totalCount = total ?? available;
  const stockText = soldOut
    ? t('listings.soldOut')
    : t('listings.stockLeftOf', { count: available, total: totalCount });
  const where = location ? `${canteenName} · ${location}` : canteenName;

  let deadlineLabel: string | null = null;
  if (left) {
    if (left.expired) deadlineLabel = t('listings.deadlinePassed');
    else if (left.hours > 0)
      deadlineLabel = t('listings.countdownHours', { hours: left.hours, minutes: left.minutes });
    else if (left.minutes > 0)
      deadlineLabel = t('listings.countdownMinutes', {
        minutes: left.minutes,
        seconds: left.seconds,
      });
    else deadlineLabel = t('listings.countdownSeconds', { seconds: left.seconds });
  }

  // The countdown is the only urgency signal in the strip; the canteen's own limit stays quiet.
  const deadlineColor =
    !left || left.expired ? 'textMuted' : urgency === 'urgent' ? 'urgency' : 'textMuted';
  const stockColor = soldOut ? 'textMuted' : lowStock ? 'urgency' : 'textMuted';
  const ctaLabel = soldOut
    ? t('listings.soldOut')
    : expired
      ? t('reserve.ended')
      : t('reserve.now');
  const consumeByTime = consumeBy ? formatTime(consumeBy, i18n.language) : null;
  const consumeByLabel = consumeByTime ? t('listings.consumeBy', { time: consumeByTime }) : null;

  const a11y = [
    t('listings.cardA11y', { title, canteen: where }),
    t('listings.priceA11y', {
      price: formatRupiah(discountPrice),
      normal: formatRupiah(normalPrice),
    }),
    deadlineLabel,
    stockText,
  ]
    .filter(Boolean)
    .join(' ');

  // Below this width the price and the pill cannot sit side by side without clipping.
  const [stacked, setStacked] = useState(true);
  const onStubLayout = (event: LayoutChangeEvent) => {
    setStacked(event.nativeEvent.layout.width < theme.layout.offerCtaStackWidth);
  };

  const body = (
    <View style={styles.cardInner}>
      <View style={styles.media}>
        <View style={unavailable ? styles.photoDim : null}>
          <PhotoThumb
            path={photoPath}
            label={title}
            category={category}
            variant="card"
            style={styles.photo}
          />
        </View>
        {percent > 0 ? (
          <View style={styles.discount}>
            <Badge label={t('listings.discountBadge', { percent })} tone="discount" solid />
          </View>
        ) : null}
      </View>

      <View style={[styles.strip, lowStock ? styles.stripLow : null]}>
        {deadlineLabel ? (
          <View style={styles.deadline}>
            <Icon name="clock" size="xs" color={deadlineColor} />
            <AppText
              variant="labelSm"
              color={deadlineColor}
              numberOfLines={1}
              style={styles.tabular}
            >
              {deadlineLabel}
            </AppText>
          </View>
        ) : null}
        {deadlineLabel ? (
          <View style={[styles.separator, lowStock ? styles.separatorLow : null]} />
        ) : null}
        <AppText
          variant="labelSm"
          color={stockColor}
          numberOfLines={1}
          style={styles.tabular}
          testID={stockTestID}
        >
          {stockText}
        </AppText>
      </View>

      <View style={styles.body}>
        <AppText variant="titleMd" color={unavailable ? 'textMuted' : 'text'} numberOfLines={2}>
          {title}
        </AppText>
        <View style={styles.place}>
          <Icon name="store" size="xs" color="textMuted" />
          <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.shrink}>
            {where}
          </AppText>
        </View>
        {consumeByLabel ? (
          <View
            style={styles.consume}
            accessible
            accessibilityLabel={t('listings.consumeByA11y', { time: consumeByTime ?? '' })}
          >
            <Icon name="utensils-crossed" size="xs" color="textMuted" />
            <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {consumeByLabel}
            </AppText>
          </View>
        ) : null}
      </View>

      <TicketTear soft />

      <View style={[styles.stub, stacked ? styles.stubStacked : null]} onLayout={onStubLayout}>
        <View style={[styles.price, unavailable ? styles.dim : null]}>
          <PriceTag normalPrice={normalPrice} discountPrice={discountPrice} hideBadge />
        </View>
        <View
          style={[
            styles.cta,
            stacked ? styles.ctaStacked : null,
            unavailable ? styles.ctaDisabled : null,
          ]}
        >
          <AppText variant="bodyStrong" color={unavailable ? 'disabledText' : 'onPrimary'}>
            {ctaLabel}
          </AppText>
          {unavailable ? null : <Icon name="arrow-right" size="sm" color="onPrimary" />}
        </View>
      </View>
    </View>
  );

  const cardStyle = styles.card;

  if (!onPress) {
    return (
      <View style={cardStyle} testID={testID}>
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
      style={cardStyle}
      testID={testID}
    >
      {body}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    overflow: 'hidden',
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    // Flush grid tile: the photo edge and deadline strip already separate it from the page,
    // so the dark elevation hairline is turned off here (no gray outline in dark mode).
    borderWidth: 0,
  },
  cardInner: { flex: 1 },
  media: { position: 'relative', backgroundColor: t.colors.surfaceAlt },
  photo: { borderRadius: 0 },
  photoDim: { opacity: t.opacity.faint },
  discount: {
    position: 'absolute',
    top: t.spacing.sm + t.spacing.xs / 2,
    left: t.spacing.sm + t.spacing.xs / 2,
  },
  strip: {
    minHeight: t.layout.offerStripHeight,
    paddingHorizontal: t.layout.cardPadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    backgroundColor: t.colors.surfaceAlt,
  },
  stripLow: { backgroundColor: t.colors.urgencySoft },
  deadline: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  separator: {
    width: 3,
    height: 3,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.textMuted,
    opacity: 0.45,
  },
  separatorLow: { backgroundColor: t.colors.urgency },
  tabular: { fontVariant: ['tabular-nums'] },
  body: {
    paddingHorizontal: t.layout.cardPadding,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.md,
    gap: t.spacing.xs,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  consume: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  shrink: { flexShrink: 1, minWidth: 0 },
  stub: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.cardPadding,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.lg,
  },
  stubStacked: { flexDirection: 'column', alignItems: 'stretch', gap: t.spacing.sm + 2 },
  price: { flexShrink: 1, minWidth: 0 },
  dim: { opacity: t.opacity.pressed },
  cta: {
    flexShrink: 0,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    backgroundColor: t.colors.primary,
  },
  ctaStacked: { width: '100%' },
  ctaDisabled: { backgroundColor: t.colors.disabledBg },
}));
