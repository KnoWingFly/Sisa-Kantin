import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  PhotoThumb,
  PressableScale,
  Skeleton,
  StatusChip,
  type StatusTone,
} from '@/components';
import { formatRupiah, formatTime } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { CanteenListing } from '../api';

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

type ActiveOffersPanelProps = {
  listings: CanteenListing[] | undefined;
  pending: boolean;
  error: boolean;
  errorMessage?: string;
  onRetry: () => void;
};

/** Up to four live offers, what is still on the tray and when it must leave. */
export function ActiveOffersPanel({
  listings,
  pending,
  error,
  errorMessage,
  onRetry,
}: ActiveOffersPanelProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const all = listings ?? [];
  const shown = all.slice(0, 4);

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <AppText variant="titleMd" role="heading" aria-level={2}>
            {t('canteen.offersPanel.title')}
          </AppText>
          {!pending && !error ? (
            <AppText variant="labelSm" color="textMuted">
              {t('canteen.offersPanel.count', { count: all.length })}
            </AppText>
          ) : null}
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('canteen.offersPanel.seeAllA11y')}
          onPress={() => router.push('/canteen/offers')}
          style={styles.link}
        >
          <AppText variant="labelMd" color="primaryText">
            {t('canteen.offersPanel.seeAll')}
          </AppText>
          <Icon name="chevron-right" size="sm" color="primaryText" />
        </PressableScale>
      </View>

      {error ? (
        <Card>
          <ErrorState message={errorMessage} onRetry={onRetry} />
        </Card>
      ) : pending ? (
        <Card style={styles.loading} aria-hidden>
          <Skeleton height={52} radius="md" />
          <Skeleton height={52} radius="md" />
        </Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon="tag"
            title={t('canteen.offersPanel.emptyTitle')}
            message={t('canteen.offersPanel.emptyMessage')}
            action={{
              label: t('canteen.offersPanel.emptyAction'),
              onPress: () => router.push('/canteen/listing/new'),
            }}
            testID="canteen-offers-empty"
          />
        </Card>
      ) : (
        <Card padding="none" style={styles.listCard} testID="canteen-active-offers">
          {shown.map((listing, index) => {
            const status = displayStatus(listing.display_status);
            const chip = STATUS[status];
            return (
              <View
                key={listing.id}
                style={[styles.offerRow, index > 0 ? styles.offerDivider : null]}
              >
                <PhotoThumb
                  path={listing.photo_path}
                  label={listing.title}
                  category={listing.category}
                  variant="thumb"
                />
                <View style={styles.offerBody}>
                  <AppText variant="labelMd" numberOfLines={1}>
                    {listing.title}
                  </AppText>
                  <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                    {t('canteen.offersPanel.meta', {
                      available: listing.quantity_available,
                      total: listing.quantity_total,
                      price: formatRupiah(listing.discount_price),
                    })}
                  </AppText>
                  <View style={styles.deadline}>
                    <Icon name="clock" size="xs" color="textMuted" />
                    <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                      {t('canteen.offersPanel.deadline', {
                        time: formatTime(listing.pickup_deadline, i18n.language),
                      })}
                    </AppText>
                  </View>
                </View>
                <StatusChip label={t(chip.key)} tone={chip.tone} />
              </View>
            );
          })}
        </Card>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  headText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    minHeight: t.layout.minTouchTarget,
    paddingLeft: t.spacing.xs,
  },
  loading: { gap: t.spacing.md },
  listCard: { gap: 0, overflow: 'hidden' },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.cardPadding,
    paddingVertical: t.spacing.md,
  },
  offerDivider: {
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  offerBody: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
