import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, type IconName, QuickAction, Screen, ScreenHeader } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useNow } from '@/hooks/useNow';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { layout, makeStyles } from '@/theme';

import {
  canteenKeys,
  fetchCanteen,
  fetchCanteenListings,
  fetchCanteenOrders,
  fetchTodaySummary,
  todayJakarta,
} from './api';
import { ActiveOffersPanel } from './home/ActiveOffersPanel';
import { LiveBoardCard } from './home/LiveBoardCard';
import { LiveDot } from './home/LiveDot';
import { OrderQueue } from './home/OrderQueue';
import { splitQueues } from './home/homeData';
import { TodaySummaryPanel } from './home/TodaySummaryPanel';
import { useCanteenRealtime } from './useCanteenRealtime';

type QuickActionItem = {
  label: string;
  icon: IconName;
  onPress: () => void;
  testID: string;
};

/**
 * Canteen Beranda (DESIGN.md section 11, screen 07): a live board that answers "what needs a hand
 * right now" first, then the queue, live offers and today's totals.
 */
export function DashboardScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const nowMs = useNow(30_000);
  const { width, wide } = useBreakpoint();
  const rail = width >= layout.canteenRailBreakpoint;
  useCanteenRealtime(canteenId);

  const canteen = useQuery({
    queryKey: canteenKeys.info,
    queryFn: () => fetchCanteen(canteenId as string),
    enabled: canteenId !== null,
  });
  const summary = useQuery({
    queryKey: canteenKeys.summary,
    queryFn: fetchTodaySummary,
    refetchInterval: 30_000,
  });
  const orders = useQuery({
    queryKey: canteenKeys.orders,
    queryFn: () => fetchCanteenOrders(canteenId as string),
    enabled: canteenId !== null,
    // Pickups don't change stock, so poll as well as listening to listing changes.
    refetchInterval: 30_000,
  });
  const listings = useQuery({
    queryKey: canteenKeys.listings('active'),
    queryFn: () => fetchCanteenListings('active'),
    enabled: canteenId !== null,
    refetchInterval: 30_000,
  });

  const retry = () => {
    void canteen.refetch();
    void summary.refetch();
    void orders.refetch();
    void listings.refetch();
  };

  const queues = useMemo(() => splitQueues(orders.data ?? [], nowMs), [orders.data, nowMs]);

  const offersPanel = (
    <ActiveOffersPanel
      listings={listings.data}
      pending={listings.isPending}
      error={listings.isError}
      errorMessage={listings.isError ? rpcErrorText(t, listings.error) : undefined}
      onRetry={retry}
    />
  );
  const summaryPanel = (
    <TodaySummaryPanel
      summary={summary.data}
      pending={summary.isPending}
      error={summary.isError}
      errorMessage={summary.isError ? rpcErrorText(t, summary.error) : undefined}
      onRetry={retry}
    />
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={summary.isRefetching || orders.isRefetching || listings.isRefetching}
      onRefresh={retry}
      testID="canteen-dashboard"
    >
      <ScreenHeader
        variant="card"
        eyebrow={formatDate(todayJakarta(nowMs), i18n.language)}
        title={canteen.data?.name ?? t('nav.home')}
        action={<NotificationBell tone="hero" />}
      >
        <View style={styles.headerMeta}>
          {canteen.data?.location ? (
            <View style={styles.location}>
              <Icon name="store" size="sm" color="onHeroMuted" />
              <AppText
                variant="body"
                color="onHeroMuted"
                numberOfLines={1}
                style={styles.locationText}
              >
                {canteen.data.location}
              </AppText>
            </View>
          ) : (
            <View style={styles.locationFlex} />
          )}
          <LivePill />
        </View>
      </ScreenHeader>

      <View style={[styles.body, rail ? styles.bodyWide : null]}>
        <View style={[styles.main, rail ? styles.mainWide : null]}>
          <LiveBoardCard
            queues={queues}
            nowMs={nowMs}
            pending={orders.isPending}
            error={orders.isError}
          />
          <QuickActions twoRows={!wide} />
          <OrderQueue
            queues={queues}
            nowMs={nowMs}
            pending={orders.isPending}
            error={orders.isError}
            errorMessage={orders.isError ? rpcErrorText(t, orders.error) : undefined}
            onRetry={retry}
          />
        </View>
        <View style={rail ? styles.rail : styles.stack}>
          {offersPanel}
          {summaryPanel}
        </View>
      </View>
    </Screen>
  );
}

function LivePill() {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.livePill} accessible accessibilityLabel={t('canteen.status.active')}>
      <LiveDot tone="hero" />
      <AppText variant="captionXs" color="onHero">
        {t('canteen.status.active')}
      </AppText>
    </View>
  );
}

/** 2x2 on phones so labels never truncate; one row from tablet up. */
function QuickActions({ twoRows }: { twoRows: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const items: QuickActionItem[] = [
    {
      label: t('canteen.quick.createListing'),
      icon: 'store',
      onPress: () => router.push('/canteen/listing/new'),
      testID: 'quick-create-listing',
    },
    {
      label: t('canteen.quick.log'),
      icon: 'clipboard-list',
      onPress: () => router.push('/canteen/log'),
      testID: 'quick-log',
    },
    {
      label: t('canteen.quick.predictions'),
      icon: 'sparkles',
      onPress: () => router.push('/canteen/predictions'),
      testID: 'quick-predictions',
    },
    {
      label: t('canteen.quick.menu'),
      icon: 'utensils',
      onPress: () => router.push('/canteen/menu'),
      testID: 'quick-menu',
    },
  ];
  const rows = twoRows ? [items.slice(0, 2), items.slice(2)] : [items];
  return (
    <View style={styles.actions}>
      {rows.map((row) => (
        <View key={row.map((item) => item.testID).join('-')} style={styles.actionRow}>
          {row.map((item) => (
            <QuickAction
              key={item.testID}
              label={item.label}
              icon={item.icon}
              onPress={item.onPress}
              testID={item.testID}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  headerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
  },
  location: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  locationText: { flex: 1, minWidth: 0 },
  locationFlex: { flex: 1 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    paddingLeft: t.spacing.xs,
    paddingRight: t.spacing.sm,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.scrim,
  },
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.lg,
  },
  bodyWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.xl,
  },
  main: { minWidth: 0, gap: t.spacing.xl },
  mainWide: { flex: 1 },
  rail: { width: t.layout.canteenRailWidth, flexShrink: 0, gap: t.spacing.xl },
  stack: { gap: t.spacing.xl },
  actions: { gap: t.spacing.sm },
  actionRow: { flexDirection: 'row', gap: t.spacing.sm },
}));
