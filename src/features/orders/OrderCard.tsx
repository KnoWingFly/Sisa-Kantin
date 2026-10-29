import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Badge, Button, CountdownPill, type BadgeTone, type IconName } from '@/components';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { cancelOrder, orderKeys, type MyOrder, type OrderStatus } from './api';
import { PickupCode } from './PickupCode';

// Status is shown by text and icon, never color alone.
const statusBadge: Record<OrderStatus, { tone: BadgeTone; icon: IconName }> = {
  reserved: { tone: 'info', icon: 'clock' },
  picked_up: { tone: 'success', icon: 'circle-check' },
  expired: { tone: 'warning', icon: 'triangle-alert' },
  cancelled: { tone: 'neutral', icon: 'x' },
};

/** Ticket-style order: summary on top, a perforated edge, then the large pickup code. */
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
  const badge = statusBadge[order.status];

  return (
    <View style={[styles.ticket, isActive ? null : styles.done]} testID={`order-${order.id}`}>
      <View style={styles.top}>
        <View style={styles.header}>
          <AppText variant="title3" numberOfLines={2} style={styles.flex}>
            {order.listing_title}
          </AppText>
          <Badge label={t(`orders.status.${order.status}`)} tone={badge.tone} icon={badge.icon} />
        </View>
        <AppText variant="caption" color="textMuted">
          {order.canteen_name}
        </AppText>
        <AppText variant="bodyStrong">
          {t('orders.summary', {
            count: order.quantity,
            total: formatRupiah(order.unit_discount_price * order.quantity),
          })}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('orders.pickupBefore', { time: formatDateTime(order.pickup_deadline, i18n.language) })}
        </AppText>
        {isActive ? <CountdownPill deadline={order.pickup_deadline} /> : null}
      </View>

      {isActive ? (
        <>
          <View
            style={styles.perforation}
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          >
            <View style={[styles.notch, styles.notchLeft]} />
            <View style={styles.dash} />
            <View style={[styles.notch, styles.notchRight]} />
          </View>
          <View style={styles.bottom}>
            <PickupCode code={order.pickup_code} />
            {cancel.error ? (
              <AppText color="danger" role="alert">
                {rpcErrorText(t, cancel.error)}
              </AppText>
            ) : null}
            {confirming ? (
              <View style={styles.confirm}>
                <AppText>{t('orders.cancelConfirm')}</AppText>
                <View style={styles.confirmRow}>
                  <View style={styles.flex}>
                    <Button
                      label={t('orders.cancelYes')}
                      variant="danger"
                      onPress={() => cancel.mutate()}
                      loading={cancel.isPending}
                      block
                    />
                  </View>
                  <View style={styles.flex}>
                    <Button
                      label={t('orders.cancelNo')}
                      variant="secondary"
                      onPress={() => setConfirming(false)}
                      disabled={cancel.isPending}
                      block
                    />
                  </View>
                </View>
              </View>
            ) : (
              <Button
                label={t('orders.cancel')}
                variant="link"
                onPress={() => setConfirming(true)}
              />
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  ticket: {
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  done: { opacity: t.opacity.pressedStrong },
  top: { gap: t.spacing.sm, padding: t.spacing.lg },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  bottom: { gap: t.spacing.md, padding: t.spacing.lg, paddingTop: t.spacing.sm },
  // The ticket "tear line": two half-circle notches in the page color and a dashed rule.
  perforation: { flexDirection: 'row', alignItems: 'center', height: t.spacing.lg },
  notch: {
    width: t.spacing.lg,
    height: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.bg,
  },
  notchLeft: { marginLeft: -t.spacing.sm },
  notchRight: { marginRight: -t.spacing.sm },
  dash: {
    flex: 1,
    borderTopWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.borderStrong,
    marginHorizontal: t.spacing.xs,
  },
  confirm: { gap: t.spacing.sm },
  confirmRow: { flexDirection: 'row', gap: t.spacing.sm },
}));
