import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { useSession } from '@/features/auth/SessionProvider';
import { CountdownText } from '@/features/listings/CountdownText';
import {
  formatCount,
  formatDateTime,
  formatRupiah,
  formatTime,
  isTodayInJakarta,
} from '@/lib/format';
import { makeStyles } from '@/theme';
import { rpcErrorText } from '@/lib/rpcErrors';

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

  return (
    <Screen>
      <Title>{t('canteen.dashboardTitle')}</Title>
      <Button
        label={t('canteen.createListing')}
        onPress={() => router.push('/canteen/listing/new')}
        testID="dashboard-create-listing"
      />
      <Button
        label={t('predictions.open')}
        variant="secondary"
        onPress={() => router.push('/canteen/predictions')}
        testID="dashboard-predictions"
      />
      {anyPending ? (
        <Loading />
      ) : anyError ? (
        <ErrorState
          message={rpcErrorText(t, summary.error ?? listings.error ?? incoming.error)}
          onRetry={retry}
        />
      ) : (
        <>
          <View style={styles.tiles} accessibilityRole="summary">
            <Tile label={t('canteen.summary.logged')} value={summary.data?.logged_items ?? 0} />
            <Tile label={t('canteen.summary.listed')} value={summary.data?.listed_portions ?? 0} />
            <Tile
              label={t('canteen.summary.reserved')}
              value={summary.data?.reserved_portions ?? 0}
            />
            <Tile
              label={t('canteen.summary.pickedUp')}
              value={summary.data?.picked_up_portions ?? 0}
            />
          </View>

          <Text style={styles.section} role="heading" aria-level={2}>
            {t('canteen.incomingTitle')}
          </Text>
          {incoming.data && incoming.data.length > 0 ? (
            incoming.data.map((order) => (
              <View key={order.id} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{order.listings.title}</Text>
                  <Text style={styles.muted}>
                    {t('canteen.incomingLine', {
                      count: order.quantity,
                      total: formatRupiah(order.quantity * order.unit_discount_price),
                      // Deadlines can be up to 24 h ahead: show the date when it is not today.
                      time: isTodayInJakarta(order.listings.pickup_deadline, incoming.dataUpdatedAt)
                        ? formatTime(order.listings.pickup_deadline, i18n.language)
                        : formatDateTime(order.listings.pickup_deadline, i18n.language),
                    })}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <EmptyState title={t('canteen.incomingEmpty')} />
          )}

          <Text style={styles.section} role="heading" aria-level={2}>
            {t('canteen.listingsTitle')}
          </Text>
          {listings.data && listings.data.length > 0 ? (
            listings.data.map((listing) => (
              <View key={listing.id} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{listing.title}</Text>
                  <View style={styles.badges}>
                    {listing.status === 'draft' ? (
                      <Text style={styles.draft}>{t('canteen.listingStatus.draft')}</Text>
                    ) : null}
                    {listing.is_simulated ? <SimulatedBadge /> : null}
                  </View>
                  <Text style={styles.muted}>
                    {t('canteen.stockLine', {
                      available: listing.quantity_available,
                      total: listing.quantity_total,
                      price: formatRupiah(listing.discount_price),
                    })}
                  </Text>
                </View>
                <CountdownText deadline={listing.pickup_deadline} />
              </View>
            ))
          ) : (
            <EmptyState title={t('canteen.listingsEmpty')} />
          )}
        </>
      )}
    </Screen>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const shown = formatCount(value, i18n.language);
  return (
    <View
      style={styles.tile}
      accessible
      accessibilityLabel={t('canteen.summary.tileA11y', { label, value: shown })}
    >
      <Text style={styles.tileValue}>{shown}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    gap: t.spacing.xs,
  },
  tileValue: { ...t.type.title1, color: t.colors.primary },
  tileLabel: { ...t.type.caption, color: t.colors.textMuted },
  section: { ...t.type.title3, color: t.colors.text, marginTop: t.spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  flex: { flex: 1, gap: 2 },
  rowTitle: { ...t.type.label, color: t.colors.text },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xs },
  draft: {
    ...t.type.caption,
    fontWeight: '700',
    color: t.colors.textMuted,
    backgroundColor: t.colors.surfaceAlt,
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.sm,
    overflow: 'hidden',
  },
  muted: { ...t.type.caption, color: t.colors.textMuted },
}));
