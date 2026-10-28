import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components';
import { CountdownText } from '@/features/listings/CountdownText';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { colors, radius, spacing, typography } from '@/theme';

import { cancelOrder, orderKeys, type MyOrder, type OrderStatus } from './api';
import { PickupCode } from './PickupCode';

const statusColors: Record<OrderStatus, { fg: string; bg: string }> = {
  reserved: { fg: colors.accent, bg: colors.accentSoft },
  picked_up: { fg: colors.success, bg: colors.successSoft },
  expired: { fg: colors.textMuted, bg: colors.surfaceMuted },
  cancelled: { fg: colors.textMuted, bg: colors.surfaceMuted },
};

export function OrderCard({ order }: { order: MyOrder }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(order.id),
    onSettled: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: orderKeys.mine });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  const isActive = order.status === 'reserved';
  const tone = statusColors[order.status];

  return (
    <View style={styles.card} testID={`order-${order.id}`}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {order.listing_title}
        </Text>
        <Text style={[styles.status, { color: tone.fg, backgroundColor: tone.bg }]}>
          {t(`orders.status.${order.status}`)}
        </Text>
      </View>
      <Text style={styles.muted}>{order.canteen_name}</Text>
      <Text style={styles.body}>
        {t('orders.summary', {
          count: order.quantity,
          total: formatRupiah(order.unit_discount_price * order.quantity),
        })}
      </Text>
      <Text style={styles.muted}>
        {t('orders.pickupBefore', { time: formatDateTime(order.pickup_deadline, i18n.language) })}
      </Text>

      {isActive ? (
        <>
          <CountdownText deadline={order.pickup_deadline} />
          <PickupCode code={order.pickup_code} />
          {cancel.error ? (
            <Text style={styles.error} role="alert">
              {rpcErrorText(t, cancel.error)}
            </Text>
          ) : null}
          {confirming ? (
            <View style={styles.confirm}>
              <Text style={styles.body}>{t('orders.cancelConfirm')}</Text>
              <View style={styles.confirmRow}>
                <View style={styles.flex}>
                  <Button
                    label={t('orders.cancelYes')}
                    variant="danger"
                    onPress={() => cancel.mutate()}
                    loading={cancel.isPending}
                  />
                </View>
                <View style={styles.flex}>
                  <Button
                    label={t('orders.cancelNo')}
                    variant="secondary"
                    onPress={() => setConfirming(false)}
                    disabled={cancel.isPending}
                  />
                </View>
              </View>
            </View>
          ) : (
            <Button
              label={t('orders.cancel')}
              variant="secondary"
              onPress={() => setConfirming(true)}
            />
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.heading, color: colors.text, flexShrink: 1 },
  status: {
    ...typography.caption,
    fontWeight: '700',
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  body: { ...typography.body, color: colors.text },
  muted: { ...typography.caption, color: colors.textMuted },
  error: { ...typography.body, color: colors.danger },
  confirm: { gap: spacing.sm },
  confirmRow: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
