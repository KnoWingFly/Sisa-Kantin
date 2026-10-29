import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  EmptyState,
  ErrorState,
  FadeIn,
  Screen,
  ScreenHeader,
  Skeleton,
} from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchMyOrders, orderKeys, type MyOrder } from './api';
import { OrderCard } from './OrderCard';

/** Splits orders into active (reserved) and history, keeping the server's order within each. */
export function splitOrders(orders: MyOrder[]): { active: MyOrder[]; history: MyOrder[] } {
  return {
    active: orders.filter((order) => order.status === 'reserved'),
    history: orders.filter((order) => order.status !== 'reserved'),
  };
}

export function MyOrdersScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const orders = useQuery({
    queryKey: orderKeys.mine,
    queryFn: fetchMyOrders,
    refetchInterval: 30_000,
  });

  const { active, history } = splitOrders(orders.data ?? []);

  return (
    <Screen width="form" refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <ScreenHeader title={t('orders.title')} />
      {orders.isPending ? (
        <View style={styles.section} aria-hidden>
          <Skeleton height={theme.layout.thumbSize * 3} radius="lg" />
          <Skeleton height={theme.layout.thumbSize * 3} radius="lg" />
        </View>
      ) : orders.isError ? (
        <ErrorState message={rpcErrorText(t, orders.error)} onRetry={() => void orders.refetch()} />
      ) : active.length + history.length === 0 ? (
        <EmptyState
          icon="ticket"
          title={t('orders.emptyTitle')}
          message={t('orders.emptyMessage')}
          action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
        />
      ) : (
        <>
          <Section title={t('orders.sectionActive')} count={active.length}>
            {active.length === 0 ? (
              <AppText color="textMuted">{t('orders.noActive')}</AppText>
            ) : (
              active.map((order, index) => (
                <FadeIn key={order.id} index={index}>
                  <OrderCard order={order} />
                </FadeIn>
              ))
            )}
          </Section>
          {history.length > 0 ? (
            <Section title={t('orders.sectionHistory')} count={history.length}>
              {history.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText variant="title2" role="heading" aria-level={2}>
          {title}
        </AppText>
        <Badge label={String(count)} tone="neutral" />
      </View>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
