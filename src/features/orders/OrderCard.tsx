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
  type IconName,
  type StatusTone,
} from '@/components';
import { timeLeftText } from '@/features/listings/timeLeft';
import { useNow } from '@/hooks/useNow';
import { formatDateTime, formatRupiah, formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { cancelOrder, orderKeys, type MyOrder, type OrderStatus } from './api';
import { historyTime } from './grouping';
import { PickupCode } from './PickupCode';

const historyTone: Record<Exclude<OrderStatus, 'reserved'>, StatusTone> = {
  picked_up: 'success',
  expired: 'neutral',
  cancelled: 'danger',
};

const historyIcon: Record<Exclude<OrderStatus, 'reserved'>, IconName> = {
  picked_up: 'circle-check',
  expired: 'alarm-clock',
  cancelled: 'circle-x',
};

type OrderCardProps = {
  order: MyOrder;
  /** Called after a successful cancel so the screen can confirm it once, not per ticket. */
  onCancelled?: () => void;
};

/** Active order = pickup ticket; anything else = a history row. */
export function OrderCard({ order, onCancelled }: OrderCardProps) {
  return order.status === 'reserved' ? (
    <OrderTicket order={order} onCancelled={onCancelled} />
  ) : (
    <OrderHistoryRow order={order} />
  );
}

/** The TicketCard of an order waiting for pickup: item, deadline strip, code, copy and cancel. */
export function OrderTicket({ order, onCancelled }: OrderCardProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const now = useNow(15_000);
  const [confirming, setConfirming] = useState(false);
  const cancel = useMutation({
    mutationFn: () => cancelOrder(order.id),
    onSuccess: () => onCancelled?.(),
    onSettled: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: orderKeys.mine });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });
  const where = order.canteen_location
    ? `${order.canteen_name} · ${order.canteen_location}`
    : order.canteen_name;
  const time = formatTime(order.pickup_deadline, i18n.language);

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
                path={order.photo_path}
                label={order.listing_title}
                category={order.category}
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
              <View style={styles.flex}>
                <AppText variant="labelSm" color="urgency">
                  {t('orders.urgencyPickup', { time })}
                </AppText>
                <AppText variant="bodyStrong" color="urgency">
                  {timeLeftText(t, order.pickup_deadline, now)}
                </AppText>
              </View>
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
              block
            />
            <Button
              label={t('orders.cancelYes')}
              variant="danger"
              onPress={() => cancel.mutate()}
              loading={cancel.isPending}
              block
            />
          </>
        }
      >
        <AppText>{t('orders.cancelConfirm')}</AppText>
      </Dialog>
    </>
  );
}

/**
 * History row: thumbnail, title and amount on the first line, then portions · canteen · time and the
 * status chip. Flat rows (no shadow) keep a long history calm and scannable. `showDate` adds the day
 * for the recent-history preview, where rows are not grouped by day.
 */
export function OrderHistoryRow({
  order,
  showDate = false,
}: {
  order: MyOrder;
  showDate?: boolean;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const status: Exclude<OrderStatus, 'reserved'> =
    order.status === 'reserved' ? 'expired' : order.status;
  const when = showDate
    ? formatDateTime(historyTime(order), i18n.language)
    : formatTime(historyTime(order), i18n.language);
  return (
    <View style={styles.row} testID={`order-${order.id}`}>
      <PhotoThumb
        path={order.photo_path}
        label={order.listing_title}
        category={order.category}
        variant="thumb"
        style={styles.rowThumb}
      />
      <View style={styles.flex}>
        <View style={styles.rowLine}>
          <AppText variant="bodyMedium" numberOfLines={1} style={[styles.flex, styles.rowTitle]}>
            {order.listing_title}
          </AppText>
          <AppText variant="labelMd" style={styles.rowAmount}>
            {formatRupiah(order.unit_discount_price * order.quantity)}
          </AppText>
        </View>
        <View style={styles.rowLine}>
          <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.flex}>
            {t('orders.historyMeta', {
              count: order.quantity,
              canteen: order.canteen_name,
              time: when,
            })}
          </AppText>
          <StatusChip
            tone={historyTone[status]}
            icon={historyIcon[status]}
            label={t(`orders.historyStatus.${status}`)}
          />
        </View>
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
  rowThumb: { width: t.layout.avatarRow, height: t.layout.avatarRow },
  rowTitle: { fontWeight: t.type.bodyStrong.fontWeight },
  rowAmount: { flexShrink: 0, fontVariant: ['tabular-nums'] },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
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
