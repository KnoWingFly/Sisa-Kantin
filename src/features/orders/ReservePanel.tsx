import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText, Button, Icon, Stepper, useMotionEnabled } from '@/components';
import { formatRupiah } from '@/lib/format';
import { rpcErrorKey, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { MAX_PORTIONS_PER_ORDER, orderKeys, reserveListing, type ReserveResult } from './api';
import { PickupCode } from './PickupCode';

type ReservePanelProps = {
  listingId: string;
  available: number;
  discountPrice: number;
  /** True when the listing is closed or past its deadline. */
  unavailable: boolean;
  /** Injected for tests; defaults to the real RPC. */
  reserve?: (listingId: string, quantity: number) => Promise<ReserveResult>;
};

/**
 * The sticky reserve bar on the listing detail (DESIGN.md section 11): quantity stepper and the
 * Reserve button with the total. After success it becomes the pickup ticket. Stock, limits and
 * the deadline are enforced by reserve_listing in the database; this only mirrors them.
 */
export function ReservePanel({
  listingId,
  available,
  discountPrice,
  unavailable,
  reserve = reserveListing,
}: ReservePanelProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const queryClient = useQueryClient();
  const maxQuantity = Math.max(0, Math.min(MAX_PORTIONS_PER_ORDER, available));
  const [quantity, setQuantity] = useState(1);
  const [panelWidth, setPanelWidth] = useState(0);
  const effectiveQuantity = Math.min(Math.max(quantity, 1), Math.max(maxQuantity, 1));
  const compact = panelWidth > 0 && panelWidth < theme.layout.reserveStackBreakpoint;
  const stacked = panelWidth > 0 && panelWidth < theme.layout.reserveStackBreakpoint - 200;
  const onPanelLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && Math.abs(nextWidth - panelWidth) > 1) setPanelWidth(nextWidth);
  };

  // A ref, not state: two taps in the same frame must still send one request.
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: () => reserve(listingId, effectiveQuantity),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.mine });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
    // A dropped connection may hide a reservation that did go through: refresh.
    onError: (error) => {
      if (rpcErrorKey(error) !== 'errors.NETWORK') return;
      void queryClient.invalidateQueries({ queryKey: orderKeys.mine });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  if (mutation.data) {
    return (
      <View style={styles.success} testID="reserve-success">
        <View style={styles.successHead}>
          <Animated.View entering={motionEnabled ? ZoomIn : undefined} style={styles.check}>
            <Icon name="check" color="onPrimary" />
          </Animated.View>
          <AppText variant="title3" color="success" role="alert" style={styles.flex}>
            {t('reserve.success')}
          </AppText>
        </View>
        <PickupCode code={mutation.data.pickup_code} />
        <AppText variant="labelSm" color="textMuted">
          {t('reserve.payAtCashier')}
        </AppText>
        <Button
          label={t('reserve.viewOrders')}
          icon="ticket"
          onPress={() => router.push('/student/orders')}
          block
        />
      </View>
    );
  }

  const soldOut = !unavailable && maxQuantity === 0;
  const disabled = unavailable || maxQuantity === 0;
  const total = discountPrice * effectiveQuantity;

  return (
    <View style={styles.bar} onLayout={onPanelLayout}>
      {mutation.error ? (
        <AppText color="danger" role="alert" testID="reserve-error">
          {rpcErrorKey(mutation.error) === 'errors.NETWORK'
            ? t('reserve.checkOrders')
            : rpcErrorText(t, mutation.error)}
        </AppText>
      ) : null}
      <View style={[styles.row, compact ? styles.compactRow : null, stacked ? styles.stackedRow : null]}>
        <View style={[styles.left, compact ? styles.leftCompact : null]}>
          <Stepper
            label={t('reserve.quantity')}
            value={effectiveQuantity}
            onChange={setQuantity}
            min={1}
            max={Math.max(maxQuantity, 1)}
            disabled={disabled || mutation.isPending}
            decreaseLabel={t('reserve.decrease')}
            increaseLabel={t('reserve.increase')}
            valueLabel={t('reserve.quantityValue', { count: effectiveQuantity })}
            valueTestID="reserve-quantity"
          />
          <View
            accessible
            accessibilityLabel={`${t('listings.totalBill')} ${formatRupiah(total)}`}
          >
            <AppText variant="labelSm" color="textMuted">
              {t('listings.totalBill')}
            </AppText>
            <AppText variant="titleMd" testID="reserve-total">
              {formatRupiah(total)}
            </AppText>
          </View>
        </View>
        <View style={[styles.cta, compact ? styles.ctaCompact : null, stacked ? styles.ctaStacked : null]}>
          <Button
            label={
              soldOut
                ? t('reserve.soldOutButton')
                : unavailable
                  ? t('reserve.ended')
                  : t('reserve.now')
            }
            icon={disabled ? undefined : 'arrow-right'}
            iconEnd
            onPress={() => {
              if (inFlight.current) return;
              inFlight.current = true;
              mutation.mutate(undefined, {
                onSettled: () => {
                  inFlight.current = false;
                },
              });
            }}
            loading={mutation.isPending}
            disabled={disabled}
            block
            testID="reserve-submit"
          />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  bar: { width: '100%', gap: t.spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  compactRow: { gap: t.spacing.sm },
  stackedRow: { flexDirection: 'column', alignItems: 'stretch' },
  left: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  leftCompact: {
    flex: 1.1,
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  cta: { flex: 1, minWidth: 0 },
  ctaCompact: { flex: 1, minWidth: 0 },
  ctaStacked: { flex: 0, width: '100%' },
  success: { gap: t.spacing.md },
  successHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  check: {
    width: t.spacing.xxl,
    height: t.spacing.xxl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.success,
  },
}));
