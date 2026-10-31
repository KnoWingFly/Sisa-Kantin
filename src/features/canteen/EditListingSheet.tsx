import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, ConsumeByChip, Stepper, TextField } from '@/components';
import { formatRupiah, formatTime, groupDigitsInput, PRICE_INPUT_MAX_LENGTH } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { updateListing, type CanteenListing } from './api';
import {
  consumeByFrom,
  cookedFromClock,
  deadlineFromClock,
  discountPriceInput,
} from './listingForm';
import { SHELF_LIFE_MAX, SHELF_LIFE_MIN } from './menuForm';

type ErrorKey =
  | 'offers.errors.price'
  | 'offers.errors.quantity'
  | 'offers.errors.time'
  | 'offers.errors.deadline'
  | 'offers.errors.deadlineAfterConsumeBy';

function currentTime(): number {
  return Date.now();
}

/**
 * Edit an open offer (update_listing): price, portions (never below reserved + picked up), pickup
 * deadline, cooking time and the "Habiskan sebelum" span. Untouched times are sent unchanged so a
 * save that only changes portions does not notify students. The database checks everything again.
 */
export function EditListingSheet({
  listing,
  onClose,
  onSaved,
}: {
  listing: CanteenListing;
  onClose: () => void;
  onSaved: () => void;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const committed = listing.quantity_total - listing.quantity_available;
  const originalHours = Math.min(
    SHELF_LIFE_MAX,
    Math.max(
      SHELF_LIFE_MIN,
      Math.round(
        (new Date(listing.consume_by).getTime() - new Date(listing.cooked_at).getTime()) /
          3_600_000,
      ),
    ),
  );
  const [price, setPrice] = useState(String(listing.discount_price));
  const [quantity, setQuantity] = useState(listing.quantity_total);
  const [deadlineText, setDeadlineText] = useState<string | null>(null);
  const [cookedText, setCookedText] = useState<string | null>(null);
  const [hours, setHours] = useState<number | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [priceCapped, setPriceCapped] = useState(false);

  const now = currentTime();
  const cookedAt =
    cookedText === null ? new Date(listing.cooked_at) : cookedFromClock(cookedText, now);
  const consumeBy =
    cookedText === null && hours === null
      ? new Date(listing.consume_by)
      : cookedAt
        ? consumeByFrom(cookedAt, hours ?? originalHours)
        : null;
  const deadline =
    deadlineText === null
      ? new Date(listing.pickup_deadline)
      : deadlineFromClock(deadlineText, now);

  const save = useMutation({
    mutationFn: async () => {
      const priceValue = /^\d{1,8}$/.test(price) ? Number(price) : null;
      if (priceValue === null || priceValue >= listing.normal_price) {
        setError('offers.errors.price');
        return false;
      }
      if (quantity < Math.max(1, committed)) {
        setError('offers.errors.quantity');
        return false;
      }
      if (!cookedAt || !consumeBy || !deadline) {
        setError('offers.errors.time');
        return false;
      }
      if (deadline.getTime() <= currentTime()) {
        setError('offers.errors.deadline');
        return false;
      }
      if (deadline.getTime() > consumeBy.getTime()) {
        setError('offers.errors.deadlineAfterConsumeBy');
        return false;
      }
      setError(null);
      await updateListing({
        id: listing.id,
        discountPrice: priceValue,
        quantityTotal: quantity,
        deadline,
        cookedAt,
        consumeBy,
      });
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      onSaved();
    },
  });

  const clock = (iso: string) => formatTime(iso, i18n.language);

  return (
    <BottomSheet
      visible
      title={t('offers.editTitle', { title: listing.title })}
      onClose={onClose}
      testID="offer-edit-sheet"
      footer={
        <>
          {error ? (
            <AppText variant="labelMd" color="danger" role="alert">
              {t(error, { min: committed, normal: formatRupiah(listing.normal_price) })}
            </AppText>
          ) : null}
          {save.isError ? (
            <AppText variant="labelMd" color="danger" role="alert">
              {rpcErrorText(t, save.error)}
            </AppText>
          ) : null}
          {listing.reserved_orders > 0 ? (
            <AppText variant="labelSm" color="textMuted">
              {t('offers.editNotifyHint', { count: listing.reserved_orders })}
            </AppText>
          ) : null}
          <Button
            label={t('offers.save')}
            icon="check"
            block
            onPress={() => save.mutate()}
            loading={save.isPending}
            testID="offer-edit-save"
          />
        </>
      }
    >
      <View style={styles.form}>
        <TextField
          label={t('offers.priceLabel')}
          placeholder={t('createListing.pricePlaceholder')}
          prefix="Rp"
          value={groupDigitsInput(price)}
          onChangeText={(text) => {
            const next = discountPriceInput(text, listing.normal_price);
            setPriceCapped(next === null);
            if (next !== null) setPrice(next);
          }}
          error={
            priceCapped
              ? t('createListing.errors.priceTooHigh', {
                  normal: formatRupiah(listing.normal_price),
                })
              : undefined
          }
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={PRICE_INPUT_MAX_LENGTH}
          helper={t('offers.normalPrice', { price: formatRupiah(listing.normal_price) })}
          testID="offer-edit-price"
        />
        <View style={styles.group}>
          <AppText variant="labelMd">{t('offers.portions')}</AppText>
          <Stepper
            label={t('offers.portions')}
            value={quantity}
            onChange={setQuantity}
            min={Math.max(1, committed)}
            max={10000}
            testID="offer-edit-quantity"
          />
          <AppText variant="labelSm" color="textMuted">
            {t('offers.portionsHint', { count: committed })}
          </AppText>
        </View>
        <TextField
          label={t('offers.deadlineLabel')}
          value={deadlineText ?? clock(listing.pickup_deadline)}
          onChangeText={setDeadlineText}
          placeholder={t('createListing.clockPlaceholder')}
          inputMode="numeric"
          maxLength={5}
          testID="offer-edit-deadline"
        />
        <TextField
          label={t('createListing.cookedAt')}
          value={cookedText ?? clock(listing.cooked_at)}
          onChangeText={setCookedText}
          placeholder={t('createListing.clockPlaceholder')}
          inputMode="numeric"
          maxLength={5}
          testID="offer-edit-cooked"
        />
        <View style={styles.group}>
          <AppText variant="labelMd">{t('menu.shelfLife')}</AppText>
          <Stepper
            label={t('menu.shelfLife')}
            value={hours ?? originalHours}
            onChange={setHours}
            min={SHELF_LIFE_MIN}
            max={SHELF_LIFE_MAX}
            valueLabel={t('menu.shelfLifeValue', { count: hours ?? originalHours })}
            testID="offer-edit-hours"
          />
          <View style={styles.consume}>
            <AppText variant="labelSm" color="textMuted">
              {t('createListing.consumeBy')}
            </AppText>
            {consumeBy ? <ConsumeByChip iso={consumeBy.toISOString()} /> : null}
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.lg },
  group: { gap: t.spacing.sm },
  consume: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexWrap: 'wrap' },
}));
