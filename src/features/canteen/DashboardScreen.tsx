import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  CountdownPill,
  EmptyState,
  ErrorState,
  FadeIn,
  Icon,
  PhotoThumb,
  Screen,
  ScreenHeader,
  SkeletonCard,
  StatTile,
  StockMeter,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { useSession } from '@/features/auth/SessionProvider';
import {
  formatCount,
  formatDateTime,
  formatRupiah,
  formatTime,
  isTodayInJakarta,
} from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { canteenKeys, fetchCanteenListings, fetchIncomingOrders, fetchTodaySummary } from './api';
import { useCanteenRealtime } from './useCanteenRealtime';

export function DashboardScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const canteenId = useSession().profile?.canteen_id ?? null;
  useCanteenRealtime(canteenId);

  const summary = useQuery({
    queryKey: canteenKeys.summary,
    queryFn: fetchTodaySummary,
    refetchInterval: 30_000,
  });
  const listings = useQuery({
    queryKey: canteenKeys.listings,
    queryFn: () => fetchCanteenListings(canteenId as string),
    enabled: canteenId !== null,
  });
  const incoming = useQuery({
    queryKey: canteenKeys.incoming,
    queryFn: () => fetchIncomingOrders(canteenId as string),
    enabled: canteenId !== null,
    // Pickups don't change stock, so poll as well as listening to listing changes.
    refetchInterval: 30_000,
  });

  const anyPending = summary.isPending || listings.isPending || incoming.isPending;
  const anyError = summary.isError || listings.isError || incoming.isError;
  const retry = () => {
    void summary.refetch();
    void listings.refetch();
    void incoming.refetch();
  };
  const count = (value: number | undefined) => formatCount(value ?? 0, i18n.language);

  return (
    <Screen refreshing={summary.isRefetching} onRefresh={retry}>
      <ScreenHeader title={t('canteen.dashboardTitle')} />
      <View style={styles.actions}>
        <Button
          label={t('canteen.createListing')}
          icon="plus"
          onPress={() => router.push('/canteen/listing/new')}
          testID="dashboard-create-listing"
        />
        <Button
          label={t('predictions.open')}
          icon="sparkles"
          variant="secondary"
          onPress={() => router.push('/canteen/predictions')}
          testID="dashboard-predictions"
        />
      </View>

      {anyPending ? (
        <View style={styles.grid} aria-hidden>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : anyError ? (
        <ErrorState
          message={rpcErrorText(t, summary.error ?? listings.error ?? incoming.error)}
          onRetry={retry}
        />
      ) : (
        <>
          <View style={styles.tiles} accessibilityRole="summary">
            <View style={styles.tileCell}>
              <StatTile
                label={t('canteen.summary.logged')}
                value={count(summary.data?.logged_items)}
                icon="clipboard-list"
              />
            </View>
            <View style={styles.tileCell}>
              <StatTile
                label={t('canteen.summary.listed')}
                value={count(summary.data?.listed_portions)}
                icon="store"
              />
            </View>
            <View style={styles.tileCell}>
              <StatTile
                label={t('canteen.summary.reserved')}
                value={count(summary.data?.reserved_portions)}
                icon="ticket"
              />
            </View>
            <View style={styles.tileCell}>
              <StatTile
                label={t('canteen.summary.pickedUp')}
                value={count(summary.data?.picked_up_portions)}
                icon="circle-check"
              />
            </View>
          </View>

          <View style={styles.columns}>
            <View style={styles.column}>
              <AppText variant="title2" role="heading" aria-level={2}>
                {t('canteen.incomingTitle')}
              </AppText>
              {incoming.data && incoming.data.length > 0 ? (
                <Card padding="none" style={styles.list}>
                  {incoming.data.map((order, index) => (
                    <FadeIn key={order.id} index={index}>
                      <View style={[styles.row, index > 0 ? styles.divider : null]}>
                        <View style={styles.rowIcon}>
                          <Icon name="ticket" color="primary" />
                        </View>
                        <View style={styles.flex}>
                          <AppText variant="bodyStrong" numberOfLines={2}>
                            {order.listings.title}
                          </AppText>
                          <AppText variant="caption" color="textMuted">
                            {t('canteen.incomingLine', {
                              count: order.quantity,
                              total: formatRupiah(order.quantity * order.unit_discount_price),
                              // Deadlines can be up to 24 h ahead: show the date when not today.
                              time: isTodayInJakarta(
                                order.listings.pickup_deadline,
                                incoming.dataUpdatedAt,
                              )
                                ? formatTime(order.listings.pickup_deadline, i18n.language)
                                : formatDateTime(order.listings.pickup_deadline, i18n.language),
                            })}
                          </AppText>
                        </View>
                        <Badge label={t('orders.status.reserved')} tone="info" icon="clock" />
                      </View>
                    </FadeIn>
                  ))}
                </Card>
              ) : (
                <EmptyState icon="ticket" title={t('canteen.incomingEmpty')} />
              )}
            </View>

            <View style={styles.column}>
              <AppText variant="title2" role="heading" aria-level={2}>
                {t('canteen.listingsTitle')}
              </AppText>
              {listings.data && listings.data.length > 0 ? (
                <Card padding="none" style={styles.list}>
                  {listings.data.map((listing, index) => (
                    <View
                      key={listing.id}
                      style={[styles.row, index > 0 ? styles.divider : null]}
                      testID={`dashboard-listing-${listing.id}`}
                    >
                      <PhotoThumb path={listing.photo_path} label={listing.title} variant="thumb" />
                      <View style={styles.flex}>
                        <AppText variant="bodyStrong" numberOfLines={2}>
                          {listing.title}
                        </AppText>
                        <View style={styles.badges}>
                          {listing.status === 'draft' ? (
                            <Badge label={t('canteen.listingStatus.draft')} />
                          ) : null}
                          {listing.is_simulated ? <SimulatedBadge /> : null}
                        </View>
                        <AppText variant="caption" color="textMuted">
                          {formatRupiah(listing.discount_price)}
                        </AppText>
                        <StockMeter
                          available={listing.quantity_available}
                          total={listing.quantity_total}
                        />
                      </View>
                      <CountdownPill deadline={listing.pickup_deadline} />
                    </View>
                  ))}
                </Card>
              ) : (
                <EmptyState
                  icon="store"
                  title={t('canteen.listingsEmpty')}
                  action={{
                    label: t('canteen.createListing'),
                    onPress: () => router.push('/canteen/listing/new'),
                  }}
                />
              )}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  grid: { gap: t.spacing.lg },
  // 2 x 2 on phones, 4 in a row when there is room.
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  tileCell: { flexGrow: 1, flexBasis: t.layout.statTileMin, minWidth: '40%' },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xl },
  column: { flexGrow: 1, flexBasis: t.layout.listingCardMin, gap: t.spacing.md },
  list: { gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    padding: t.spacing.md,
  },
  divider: { borderTopWidth: t.layout.hairline, borderTopColor: t.colors.border },
  rowIcon: {
    width: t.layout.thumbSize,
    height: t.layout.thumbSize,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xs },
}));
