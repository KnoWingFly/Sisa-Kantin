import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  EmptyState,
  ErrorState,
  AppText,
  FadeIn,
  ResponsiveGrid,
  Screen,
  SegmentedControl,
  Skeleton,
  StatusChip,
} from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import { fetchMyOrders, fetchOrderExtras, orderKeys, type MyOrder } from './api';
import { OrderCard } from './OrderCard';

/** Splits orders into active (reserved) and history, keeping the server's order within each. */
export function splitOrders(orders: MyOrder[]): { active: MyOrder[]; history: MyOrder[] } {
  return {
    active: orders.filter((order) => order.status === 'reserved'),
    history: orders.filter((order) => order.status !== 'reserved'),
  };
}

type Tab = 'active' | 'history';
const RECENT_HISTORY = 3;

export function MyOrdersScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const [tab, setTab] = useState<Tab>('active');
  const orders = useQuery({
    queryKey: orderKeys.mine,
    queryFn: fetchMyOrders,
    refetchInterval: 30_000,
  });
  const ids = (orders.data ?? []).map((o) => o.listing_id);
  const extras = useQuery({
    queryKey: orderKeys.extras(ids),
    queryFn: () => fetchOrderExtras(ids),
    enabled: orders.isSuccess && ids.length > 0,
  });

  const { active, history } = splitOrders(orders.data ?? []);
  const list = tab === 'active' ? active : history;

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={orders.isRefetching}
      onRefresh={() => void orders.refetch()}
    >
      <StudentPageHeader
        title={t('orders.screenTitle')}
        icon="receipt"
        bottom="xl"
        action={
          active.length > 0 ? (
            <StatusChip tone="primary" label={t('orders.pendingChip', { count: active.length })} />
          ) : null
        }
      >
        <SegmentedControl
          tone={breakpoint === 'phone' ? 'hero' : 'default'}
          label={t('orders.tabsLabel')}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'active',
              icon: 'timer',
              label: t('orders.tabActive', { count: active.length }),
            },
            {
              value: 'history',
              icon: 'history',
              label: t('orders.tabHistory', { count: history.length }),
            },
          ]}
        />
      </StudentPageHeader>
      <View style={[styles.body, breakpoint !== 'phone' ? styles.bodyWide : null]}>
        {orders.isPending ? (
          <View style={styles.list} aria-hidden>
            <Skeleton height={theme.layout.thumbSize * 5} radius="lg" />
            <Skeleton height={theme.layout.thumbSize * 2} radius="lg" />
          </View>
        ) : orders.isError ? (
          <ErrorState
            message={rpcErrorText(t, orders.error)}
            onRetry={() => orders.refetch()}
          />
        ) : list.length === 0 ? (
          tab === 'active' && history.length === 0 ? (
            <EmptyState
              icon="ticket"
              title={t('orders.emptyTitle')}
              message={t('orders.emptyMessage')}
              action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
            />
          ) : (
            <EmptyState
              icon={tab === 'active' ? 'ticket' : 'history'}
              title={tab === 'active' ? t('orders.noActive') : t('orders.historyEmpty')}
            />
          )
        ) : (
          <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={2}>
            {list.map((order, index) => (
              <FadeIn key={order.id} index={index}>
                <OrderCard order={order} extra={extras.data?.[order.listing_id]} />
              </FadeIn>
            ))}
          </ResponsiveGrid>
        )}
        {tab === 'active' && active.length > 0 && history.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="titleMd" role="heading" aria-level={2}>
              {t('orders.recentHistory')}
            </AppText>
            <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={2} gap="sm">
              {history.slice(0, RECENT_HISTORY).map((order) => (
                <OrderCard key={order.id} order={order} extra={extras.data?.[order.listing_id]} />
              ))}
            </ResponsiveGrid>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: {
    padding: t.layout.gutter,
    paddingBottom: t.spacing.xxl,
    marginTop: -t.spacing.md,
    gap: t.spacing.xl,
  },
  bodyWide: { marginTop: 0 },
  list: { gap: t.spacing.lg },
  section: { gap: t.spacing.md },
  rows: { gap: t.spacing.sm },
}));
