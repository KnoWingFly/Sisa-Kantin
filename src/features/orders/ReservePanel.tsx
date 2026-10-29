import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components';
import { formatRupiah } from '@/lib/format';
import { rpcErrorKey, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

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

export function ReservePanel({
  listingId,
  available,
  discountPrice,
  unavailable,
  reserve = reserveListing,
}: ReservePanelProps) {
  const styles = useStyles();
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
        <Text style={styles.successTitle} role="alert">
          {t('reserve.success')}
        </Text>
        <PickupCode code={mutation.data.pickup_code} />
        <Text style={styles.note}>{t('reserve.payAtCashier')}</Text>
        <Button label={t('reserve.viewOrders')} onPress={() => router.push('/student/orders')} />
      </View>
    );
  }

  const disabled = unavailable || maxQuantity === 0;

  return (
    <View style={styles.panel}>
      <Text style={styles.label} nativeID="quantity-label">
        {t('reserve.quantity')}
      </Text>
      <View style={styles.stepper} role="group" aria-labelledby="quantity-label">
        <StepButton
          label="−"
          accessibilityLabel={t('reserve.decrease')}
          disabled={disabled || effectiveQuantity <= 1 || mutation.isPending}
          onPress={() => setQuantity(effectiveQuantity - 1)}
        />
        <Text
          style={styles.quantity}
          accessibilityLabel={t('reserve.quantityValue', { count: effectiveQuantity })}
          testID="reserve-quantity"
        >
          {effectiveQuantity}
        </Text>
        <StepButton
          label="+"
          accessibilityLabel={t('reserve.increase')}
          disabled={disabled || effectiveQuantity >= maxQuantity || mutation.isPending}
          onPress={() => setQuantity(effectiveQuantity + 1)}
        />
      </View>
      <Text style={styles.note}>{t('reserve.maxPerOrder', { max: MAX_PORTIONS_PER_ORDER })}</Text>

      {mutation.error ? (
        <Text style={styles.error} role="alert" testID="reserve-error">
          {rpcErrorKey(mutation.error) === 'errors.NETWORK'
            ? t('reserve.checkOrders')
            : rpcErrorText(t, mutation.error)}
        </Text>
      ) : null}

      <Button
        label={
          disabled
            ? t('reserve.unavailable')
            : t('reserve.button', {
                count: effectiveQuantity,
                total: formatRupiah(discountPrice * effectiveQuantity),
              })
        }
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
        testID="reserve-submit"
      />
      <Text style={styles.note}>{t('reserve.payAtCashier')}</Text>
    </View>
  );
}

type StepButtonProps = {
  label: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ label, accessibilityLabel, disabled, onPress }: StepButtonProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, disabled && styles.stepDisabled]}
    >
      <Text style={styles.stepLabel} aria-hidden importantForAccessibility="no">
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  panel: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  label: { ...t.type.label, color: t.colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  step: {
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { borderColor: t.colors.border, opacity: 0.5 },
  stepLabel: { fontSize: 24, lineHeight: 28, color: t.colors.primary, fontWeight: '700' },
  quantity: { ...t.type.title1, minWidth: 32, textAlign: 'center', color: t.colors.text },
  note: { ...t.type.caption, color: t.colors.textMuted },
  error: { ...t.type.body, color: t.colors.danger },
  success: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    backgroundColor: t.colors.successSoft,
    borderRadius: t.radius.lg,
  },
  successTitle: { ...t.type.title3, color: t.colors.success },
}));
