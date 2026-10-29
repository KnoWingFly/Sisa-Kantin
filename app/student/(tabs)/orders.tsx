import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { fetchMyOrders, orderKeys } from '@/features/orders/api';
import { OrderCard } from '@/features/orders/OrderCard';
import { rpcErrorText } from '@/lib/rpcErrors';

export default function MyOrders() {
  const { t } = useTranslation();
  const orders = useQuery({
    queryKey: orderKeys.mine,
    queryFn: fetchMyOrders,
    refetchInterval: 30_000,
  });

  // Active orders first, then history (newest first, as returned).
  const sorted = orders.data
    ? [...orders.data].sort(
        (a, b) => Number(b.status === 'reserved') - Number(a.status === 'reserved'),
      )
    : [];

  return (
    <Screen width="form">
      <Title>{t('orders.title')}</Title>
      {orders.isPending ? (
        <Loading />
      ) : orders.isError ? (
        <ErrorState message={rpcErrorText(t, orders.error)} onRetry={() => void orders.refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyState title={t('orders.emptyTitle')} message={t('orders.emptyMessage')} />
      ) : (
        sorted.map((order) => <OrderCard key={order.id} order={order} />)
      )}
    </Screen>
  );
}
