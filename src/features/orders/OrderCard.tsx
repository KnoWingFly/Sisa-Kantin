import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components';
import { CountdownText } from '@/features/listings/CountdownText';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { cancelOrder, orderKeys, type MyOrder, type OrderStatus } from './api';
import { PickupCode } from './PickupCode';

const statusTokens: Record<OrderStatus, { fg: keyof ColorTokens; bg: keyof ColorTokens }> = {
  reserved: { fg: 'accent', bg: 'accentSoft' },
  picked_up: { fg: 'success', bg: 'successSoft' },
  expired: { fg: 'textMuted', bg: 'surfaceAlt' },
  cancelled: { fg: 'textMuted', bg: 'surfaceAlt' },
};

export function OrderCard({ order }: { order: MyOrder }) {
  const styles = useStyles();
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
  const theme = useTheme();
  const tokens = statusTokens[order.status];
  const tone = { fg: theme.colors[tokens.fg], bg: theme.colors[tokens.bg] };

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

const useStyles = makeStyles((t) => ({
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  title: { ...t.type.title3, color: t.colors.text, flexShrink: 1 },
  status: {
    ...t.type.caption,
    fontWeight: '700',
    alignSelf: 'flex-start',
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  body: { ...t.type.body, color: t.colors.text },
  muted: { ...t.type.caption, color: t.colors.textMuted },
  error: { ...t.type.body, color: t.colors.danger },
  confirm: { gap: t.spacing.sm },
  confirmRow: { flexDirection: 'row', gap: t.spacing.sm },
  flex: { flex: 1 },
}));
