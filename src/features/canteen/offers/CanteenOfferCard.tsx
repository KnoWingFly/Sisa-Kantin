import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  ConsumeByChip,
  Icon,
  PhotoThumb,
  PopOnChange,
  PriceTag,
  StatusChip,
  type StatusTone,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { useNow } from '@/hooks/useNow';
import { countdown, discountPercent, formatTime } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { CanteenListing } from '../api';
import { StockSplit } from './StockSplit';

type DisplayStatus = 'active' | 'sold_out' | 'expired' | 'cancelled' | 'closed';

const STATUS: Record<DisplayStatus, { tone: StatusTone; key: `offers.status.${DisplayStatus}` }> = {
  active: { tone: 'success', key: 'offers.status.active' },
  sold_out: { tone: 'neutral', key: 'offers.status.sold_out' },
  expired: { tone: 'neutral', key: 'offers.status.expired' },
  cancelled: { tone: 'danger', key: 'offers.status.cancelled' },
  closed: { tone: 'neutral', key: 'offers.status.closed' },
};

function displayStatus(value: string): DisplayStatus {
  return value in STATUS ? (value as DisplayStatus) : 'closed';
}

type CanteenOfferCardProps = {
  listing: CanteenListing;
  onEdit?: () => void;
  onRemove?: () => void;
};

/**
 * One offer on the canteen's Penawaran board (direction: Etalase). The photo is the hero, the
 * stock reads as one honest sentence, and the deadline is the only urgency signal on the card.
 */
export function CanteenOfferCard({ listing, onEdit, onRemove }: CanteenOfferCardProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const nowMs = useNow(30_000);
  const status = STATUS[displayStatus(listing.display_status)];
  const soldOut = listing.display_status === 'sold_out';
  const percent = discountPercent(listing.normal_price, listing.discount_price);
  const left = countdown(listing.pickup_deadline, nowMs);
  const minutesLeft = Math.ceil(left.totalSeconds / 60);
  const urgent = !left.expired && left.totalSeconds <= theme.layout.urgentMinutes * 60;
  const live = status.key === 'offers.status.active';
  const distance = left.expired
    ? t('listings.deadlinePassed')
    : left.totalSeconds < 3_600
      ? t('listings.minutesLeft', { count: Math.max(1, minutesLeft) })
      : left.minutes > 0
        ? t('offers.hoursMinutesLeft', { hours: left.hours, minutes: left.minutes })
        : t('offers.hoursLeft', { value: left.hours });
  const picked = listing.picked_portions;
  const reserved = listing.reserved_portions;
  const available = listing.quantity_available;
  const total = listing.quantity_total;

  return (
    <Card padding="none" style={styles.card} testID={`offer-${listing.id}`}>
      <View style={styles.media}>
        <PhotoThumb
          variant="card"
          path={listing.photo_path}
          label={listing.title}
          category={listing.category}
          style={[styles.photo, soldOut ? styles.photoSoldOut : null]}
        />
        <View style={styles.badges} pointerEvents="none">
          {percent > 0 ? <Badge solid tone="discount" label={`-${percent}%`} /> : null}
          {soldOut ? <Badge solid tone="neutral" label={t('offers.status.sold_out')} /> : null}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="titleMd" numberOfLines={2} style={styles.flex}>
            {listing.title}
          </AppText>
          <StatusChip label={t(status.key)} tone={status.tone} />
        </View>

        <PriceTag
          normalPrice={listing.normal_price}
          discountPrice={listing.discount_price}
          hideBadge
        />

        <View style={styles.stock}>
          <View style={styles.stockHead}>
            <PopOnChange
              trigger={available}
              from={theme.motion.pulseScale}
              style={styles.stockValue}
            >
              <AppText variant="titleLg" style={styles.tabular}>
                {t('offers.stockLeft', { value: available })}
              </AppText>
            </PopOnChange>
            <AppText variant="labelSm" color="textMuted" style={styles.tabular}>
              {t('offers.stockOfTotal', { total })}
            </AppText>
          </View>
          <StockSplit
            total={total}
            available={available}
            reserved={reserved}
            picked={picked}
            testID={`offer-stock-${listing.id}`}
          />
          {picked + reserved > 0 ? (
            <AppText variant="labelSm" color="textMuted" style={styles.tabular}>
              {t('offers.stockBreakdown', { picked, reserved })}
            </AppText>
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Icon name="clock" size="sm" color="textMuted" />
            <AppText variant="labelSm" color="textMuted">
              {t('offers.deadline', { time: formatTime(listing.pickup_deadline, i18n.language) })}
            </AppText>
          </View>
          {live ? (
            <AppText variant="labelSm" color={urgent ? 'urgency' : 'textMuted'}>
              {distance}
            </AppText>
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <ConsumeByChip iso={listing.consume_by} />
          {listing.is_simulated ? <SimulatedBadge /> : null}
        </View>

        {onEdit || onRemove ? (
          <View style={styles.actions}>
            {onRemove ? (
              <Button
                label={listing.total_orders > 0 ? t('offers.cancel') : t('offers.delete')}
                variant="ghost"
                size="compact"
                onPress={onRemove}
                testID={`offer-remove-${listing.id}`}
              />
            ) : null}
            {onEdit ? (
              <Button
                label={t('offers.edit')}
                icon="pencil"
                variant="secondary"
                size="compact"
                onPress={onEdit}
                testID={`offer-edit-${listing.id}`}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export { displayStatus };

const useStyles = makeStyles((t) => ({
  card: { overflow: 'hidden' },
  media: { position: 'relative' },
  photo: { borderRadius: 0 },
  photoSoldOut: { opacity: t.opacity.disabled },
  badges: {
    position: 'absolute',
    top: t.spacing.md,
    left: t.spacing.md,
    right: t.spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
  },
  body: { padding: t.layout.cardPadding, gap: t.spacing.md },
  flex: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  stock: { gap: t.spacing.xs },
  stockHead: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs },
  stockValue: { alignSelf: 'flex-start' },
  tabular: { fontVariant: ['tabular-nums'] },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
    paddingTop: t.spacing.xs,
  },
}));
