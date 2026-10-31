import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  ConsumeByChip,
  PressableScale,
  Button,
  Dialog,
  Icon,
  PhotoThumb,
  StatusChip,
  TicketCard,
  type StatusTone,
} from '@/components';
import { timeLeftText } from '@/features/listings/timeLeft';
import { useNow } from '@/hooks/useNow';
import { formatDateTime, formatRupiah, formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { cancelOrder, orderKeys, type MyOrder, type OrderExtra, type OrderStatus } from './api';
import { PickupCode } from './PickupCode';

const historyTone: Record<Exclude<OrderStatus, 'reserved'>, StatusTone> = {
  picked_up: 'success',
  expired: 'neutral',
  cancelled: 'danger',
};

/** Active order = pickup ticket; anything else = a history row. */
export function OrderCard({ order, extra }: { order: MyOrder; extra?: OrderExtra }) {
  return order.status === 'reserved' ? (
    <OrderTicket order={order} extra={extra} />
  ) : (
    <OrderHistoryRow order={order} extra={extra} />
  );
}

/** The TicketCard of an order waiting for pickup: item, deadline strip, code, copy and cancel. */
export function OrderTicket({ order, extra }: { order: MyOrder; extra?: OrderExtra }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const now = useNow(15_000);
  const [confirming, setConfirming] = useState(false);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(order.id),
    onSettled: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: orderKeys.mine });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });
  const where = extra?.location ? `${order.canteen_name} · ${extra.location}` : order.canteen_name;

  return (
    <>
      <TicketCard
        testID={`order-${order.id}`}
        accent
        top={
          <>
            <View style={styles.head}>
              <View style={[styles.flex, styles.whereRow]}>
                <Icon name="store" size="sm" color="primaryText" />
                <AppText variant="labelMd" color="textMuted" numberOfLines={2} style={styles.flex}>
                  {where}
                </AppText>
              </View>
              <StatusChip tone="success" icon="circle-check" label={t('orders.readyChip')} />
            </View>
            <View style={styles.item}>
              <PhotoThumb
                path={extra?.photo_path}
                label={order.listing_title}
                category={extra?.category}
                variant="thumb"
              />
              <View style={styles.flex}>
                <AppText variant="titleMd" numberOfLines={2}>
                  {t('orders.itemLine', { title: order.listing_title, count: order.quantity })}
                </AppText>
                <AppText variant="labelMd" color="textMuted">
                  {t('orders.itemPrice', {
                    total: formatRupiah(order.unit_discount_price * order.quantity),
                  })}
                </AppText>
              </View>
            </View>
            <View style={styles.strip} accessibilityRole="text">
              <Icon name="alarm-clock" size="md" color="urgency" />
              <AppText variant="labelMd" color="urgency" style={styles.flex}>
                {t('orders.urgencyStrip', {
                  time: formatTime(order.pickup_deadline, i18n.language),
                  left: timeLeftText(t, order.pickup_deadline, now),
                })}
              </AppText>
            </View>
            {order.consume_by ? <ConsumeByChip iso={order.consume_by} /> : null}
          </>
        }
        bottom={
          <>
            <PickupCode code={order.pickup_code} />
            {cancel.error ? (
              <AppText color="danger" role="alert">
                {rpcErrorText(t, cancel.error)}
              </AppText>
            ) : null}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('orders.cancel')}
              onPress={() => setConfirming(true)}
              style={styles.cancel}
              testID={`cancel-${order.id}`}
            >
              <AppText variant="labelMd" color="danger">
                {t('orders.cancel')}
              </AppText>
            </PressableScale>
          </>
        }
      />
      <Dialog
        visible={confirming}
        title={t('orders.cancelTitle')}
        onClose={() => setConfirming(false)}
        dismissable={!cancel.isPending}
        footer={
          <>
            <Button
              label={t('orders.cancelNo')}
              variant="secondary"
              onPress={() => setConfirming(false)}
              disabled={cancel.isPending}
            />
            <Button
              label={t('orders.cancelYes')}
              variant="danger"
              onPress={() => cancel.mutate()}
              loading={cancel.isPending}
            />
          </>
        }
      >
        <AppText>{t('orders.cancelConfirm')}</AppText>
      </Dialog>
    </>
  );
}

/** History row: thumbnail, title, canteen, total, date and a status chip. */
export function OrderHistoryRow({ order, extra }: { order: MyOrder; extra?: OrderExtra }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const status = order.status === 'reserved' ? 'expired' : order.status;
  const date = formatDateTime(order.picked_up_at ?? order.created_at, i18n.language);
  return (
    <View style={styles.row} testID={`order-${order.id}`}>
      <PhotoThumb
        path={extra?.photo_path}
        label={order.listing_title}
        category={extra?.category}
        variant="thumb"
        style={styles.rowThumb}
      />
      <View style={styles.flex}>
        <AppText variant="bodyMedium" numberOfLines={1} style={styles.rowTitle}>
          {order.listing_title}
        </AppText>
        <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
          {`${order.canteen_name} · ${formatRupiah(order.unit_discount_price * order.quantity)}`}
        </AppText>
      </View>
      <View style={styles.rowEnd}>
        <StatusChip tone={historyTone[status]} label={t(`orders.historyStatus.${status}`)} />
        <AppText variant="captionXs" color="textMuted">
          {date}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  whereRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  cancel: {
    alignSelf: 'center',
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
  },
  rowThumb: { width: t.layout.avatar.md, height: t.layout.avatar.md },
  rowTitle: { fontWeight: t.type.bodyStrong.fontWeight },
  rowEnd: { alignItems: 'flex-end', gap: t.spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.urgencySoft,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
}));
