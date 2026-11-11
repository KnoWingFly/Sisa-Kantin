import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, CheckSuccess, Icon, PopOnChange, Stepper } from '@/components';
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
  /** Preformatted "Ambil sebelum 18.30 WIB" for the success ticket. */
  pickupLabel?: string;
  /** Injected for tests; defaults to the real RPC. */
  reserve?: (listingId: string, quantity: number) => Promise<ReserveResult>;
};

/**
 * The sticky reserve dock on the listing detail (DESIGN.md section 11): quantity and total on one
 * line, a full-width Reserve button that names the quantity and total, and the cashier note. After
 * success it becomes a compact pickup ticket with the code (the full QR stays in Pesanan). Stock,
 * limits and the deadline are enforced by reserve_listing in the database; this only mirrors them.
 */
export function ReservePanel({
  listingId,
  available,
  discountPrice,
  unavailable,
  pickupLabel,
  reserve = reserveListing,
}: ReservePanelProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const maxQuantity = Math.max(0, Math.min(MAX_PORTIONS_PER_ORDER, available));
  const [quantity, setQuantity] = useState(1);
  const effectiveQuantity = Math.min(Math.max(quantity, 1), Math.max(maxQuantity, 1));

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
          <CheckSuccess size="sm" />
          <View style={styles.flex}>
            <AppText variant="titleMd" color="success" role="alert">
              {t('reserve.success')}
            </AppText>
            <AppText variant="labelSm" color="textMuted">
              {t('reserve.showAtCashier')}
            </AppText>
          </View>
        </View>
        <PopOnChange
          trigger={mutation.data.pickup_code}
          popOnMount
          from={theme.motion.successCodeFrom}
        >
          <PickupCode code={mutation.data.pickup_code} compact />
        </PopOnChange>
        {pickupLabel ? (
          <View style={styles.deadline}>
            <Icon name="clock" size="xs" color="textMuted" />
            <AppText variant="labelSm" color="textMuted">
              {pickupLabel}
            </AppText>
          </View>
        ) : null}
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
    <View style={styles.bar}>
      {mutation.error ? (
        <AppText color="danger" role="alert" testID="reserve-error">
          {rpcErrorKey(mutation.error) === 'errors.NETWORK'
            ? t('reserve.checkOrders')
            : rpcErrorText(t, mutation.error)}
        </AppText>
      ) : null}
      <View style={styles.topRow}>
        <View style={styles.qtyCol}>
          <AppText variant="labelSm" color="textMuted">
            {t('reserve.quantity')}
          </AppText>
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
        </View>
        <View
          style={styles.totalCol}
          accessible
          accessibilityLabel={`${t('listings.totalBill')} ${formatRupiah(total)}`}
        >
          <AppText variant="labelSm" color="textMuted" align="right">
            {t('listings.totalBill')}
          </AppText>
          <AppText variant="titleMd" align="right" testID="reserve-total">
            {formatRupiah(total)}
          </AppText>
        </View>
      </View>
      <Button
        label={
          soldOut
            ? t('reserve.soldOutButton')
            : unavailable
              ? t('reserve.ended')
              : t('reserve.nowWithTotal', {
                  count: effectiveQuantity,
                  total: formatRupiah(total),
                })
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
      <AppText variant="labelSm" color="textMuted" align="center">
        {t('reserve.payAtCashier')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  bar: { width: '100%', gap: t.spacing.sm },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  qtyCol: { width: t.layout.reserveStepperWidth, gap: t.spacing.xs / 2 },
  totalCol: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  success: { gap: t.spacing.md },
  successHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
