import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  ConsumeByChip,
  EmptyState,
  ErrorState,
  JellyRadio,
  PhotoThumb,
  Screen,
  Skeleton,
  Stepper,
  StatusChip,
  Switch,
  TextField,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatRupiah, formatTime, groupDigitsInput, PRICE_INPUT_MAX_LENGTH } from '@/lib/format';
import { rpcErrorKey, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  bulkErrorIndex,
  canteenKeys,
  createListingsBulk,
  fetchCanteenListings,
  fetchLogs,
  fetchMenu,
  fetchStoredPredictions,
  todayJakarta,
  type BulkListingInput,
  type MenuItem,
} from './api';
import {
  consumeByFrom,
  cookedFromClock,
  deadlineFromClock,
  deadlineFromNow,
  discountPriceInput,
  listingFormErrors,
  listingFormSchema,
  type ListingFormErrorKey,
} from './listingForm';
import { PlainHeader } from './PlainHeader';
import { priceForDiscount } from './predictions';

const CHIP_PERCENTS = [30, 40, 50] as const;
const QUICK_DEADLINES = [
  { minutes: 30, key: 'createListing.deadline30' },
  { minutes: 60, key: 'createListing.deadline60' },
  { minutes: 120, key: 'createListing.deadline120' },
] as const;
/** Same cap as create_listings_bulk. */
const MAX_BULK = 20;

type Row = {
  include: boolean;
  quantity: number;
  price: string;
  deadline: Date | null;
  mode: number | 'custom' | null;
  clock: string;
  /** null = the time the screen opened. */
  cookedText: string | null;
};

type RowErrors = Partial<Record<string, ListingFormErrorKey>>;

function currentTime(): number {
  return Date.now();
}

/**
 * "Buat penawaran dari sisa": one row per menu item with leftover in today's log. Portions start
 * at the leftover (editable); price and pickup deadline are set per row; everything is published
 * in one transaction (create_listings_bulk), so either all offers go live or none.
 */
export function BulkListingScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const date = todayJakarta();

  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });
  const logs = useQuery({
    queryKey: canteenKeys.todayLogs(date),
    queryFn: () => fetchLogs(canteenId as string, date),
    enabled: canteenId !== null,
  });
  const active = useQuery({
    queryKey: canteenKeys.listings('active'),
    queryFn: () => fetchCanteenListings('active'),
    enabled: canteenId !== null,
  });
  const stored = useQuery({
    queryKey: canteenKeys.stored,
    queryFn: fetchStoredPredictions,
    enabled: canteenId !== null,
  });

  const [openedAt] = useState(currentTime);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [errors, setErrors] = useState<Record<string, RowErrors>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  const leftoverOf = new Map((logs.data ?? []).map((l) => [l.menu_item_id, l.leftover]));
  const offered = new Set((active.data ?? []).map((l) => l.menu_item_id));
  const items = (menu.data ?? []).filter(
    (item) => item.is_active && (leftoverOf.get(item.id) ?? 0) > 0,
  );

  function rowOf(item: MenuItem): Row {
    return (
      rows[item.id] ?? {
        // Items that already have an open offer start unticked to avoid duplicates.
        include: !offered.has(item.id),
        quantity: leftoverOf.get(item.id) ?? 1,
        price: '',
        deadline: null,
        mode: null,
        clock: '',
        cookedText: null,
      }
    );
  }

  function update(item: MenuItem, patch: Partial<Row>) {
    setRows((current) => ({ ...current, [item.id]: { ...rowOf(item), ...patch } }));
    setErrors((current) => ({ ...current, [item.id]: {} }));
    setSubmitError(null);
  }

  const cookedOf = (row: Row) =>
    row.cookedText === null ? new Date(openedAt) : cookedFromClock(row.cookedText, openedAt);
  const chosen = items.filter((item) => rowOf(item).include);
  const total = chosen.reduce((sum, item) => {
    const row = rowOf(item);
    return sum + (/^\d{1,8}$/.test(row.price) ? Number(row.price) * row.quantity : 0);
  }, 0);

  async function submit() {
    if (submitting || inFlight.current) return;
    setSubmitError(null);
    if (chosen.length === 0) {
      setSubmitError(t('bulkListing.noneSelected'));
      return;
    }
    if (chosen.length > MAX_BULK) {
      setSubmitError(t('bulkListing.tooMany', { max: MAX_BULK }));
      return;
    }
    const now = currentTime();
    const nextErrors: Record<string, RowErrors> = {};
    const payload: BulkListingInput[] = [];
    for (const item of chosen) {
      const row = rowOf(item);
      const cookedAt = cookedOf(row);
      if (!cookedAt) {
        nextErrors[item.id] = { cookedAt: 'createListing.errors.cookedAt' };
        continue;
      }
      const consumeBy = consumeByFrom(cookedAt, item.shelf_life_hours);
      const parsed = listingFormSchema(item.normal_price, now, consumeBy).safeParse({
        menuItemId: item.id,
        quantity: String(row.quantity),
        discountPrice: row.price,
        deadline: row.deadline ?? undefined,
        title: '',
        description: '',
      });
      if (!parsed.success) {
        nextErrors[item.id] = listingFormErrors(parsed.error);
        continue;
      }
      payload.push({
        menuItemId: item.id,
        quantity: parsed.data.quantity,
        discountPrice: parsed.data.discountPrice,
        deadline: parsed.data.deadline,
        cookedAt,
        consumeBy,
      });
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSubmitError(t('bulkListing.fixRows'));
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    try {
      await createListingsBulk(payload);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      router.replace('/canteen/offers');
    } catch (error) {
      if (rpcErrorKey(error) === 'errors.NETWORK') {
        void queryClient.invalidateQueries({ queryKey: ['canteen'] });
        setSubmitError(t('bulkListing.checkOffers'));
        return;
      }
      const index = bulkErrorIndex(error);
      const failed = index !== null ? payload[index] : undefined;
      const name = failed ? items.find((i) => i.id === failed.menuItemId)?.name : undefined;
      setSubmitError(
        name
          ? t('bulkListing.itemFailed', { name, reason: rpcErrorText(t, error) })
          : rpcErrorText(t, error),
      );
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const header = <PlainHeader title={t('bulkListing.title')} hint={t('bulkListing.hint')} back />;

  if (menu.isPending || logs.isPending) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body} aria-hidden>
          <Skeleton height={220} radius="md" />
          <Skeleton height={220} radius="md" />
        </View>
      </Screen>
    );
  }
  if (menu.isError || logs.isError) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body}>
          <ErrorState
            message={rpcErrorText(t, menu.error ?? logs.error)}
            onRetry={() => {
              void menu.refetch();
              void logs.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }
  if (items.length === 0) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body}>
          <EmptyState
            icon="clipboard-list"
            title={t('bulkListing.emptyTitle')}
            message={t('bulkListing.emptyMessage')}
            action={{ label: t('nav.dailyLog'), onPress: () => router.navigate('/canteen/log') }}
          />
        </View>
      </Screen>
    );
  }

  const footer = (
    <View style={styles.dock}>
      {submitError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="bulk-error">
          {submitError}
        </AppText>
      ) : null}
      <View style={styles.dockRow}>
        <View style={styles.flex}>
          <AppText variant="labelSm" color="textMuted">
            {t('bulkListing.dockCount', { count: chosen.length })}
          </AppText>
          <AppText variant="titleLg">{formatRupiah(total)}</AppText>
        </View>
        <Button
          label={t('bulkListing.submit', { count: chosen.length })}
          icon="zap"
          onPress={() => void submit()}
          loading={submitting}
          disabled={chosen.length === 0}
          testID="bulk-submit"
        />
      </View>
    </View>
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={footer}
      cap={theme.layout.formWideWidth}
      testID="bulk-listing"
    >
      {header}
      <View style={styles.body}>
        {items.map((item) => (
          <BulkRow
            key={item.id}
            item={item}
            row={rowOf(item)}
            leftover={leftoverOf.get(item.id) ?? 0}
            alreadyOffered={offered.has(item.id)}
            recommended={
              stored.data?.find((p) => p.menu_item_id === item.id)?.suggested_discount_percent ??
              null
            }
            cookedAt={cookedOf(rowOf(item))}
            errors={errors[item.id] ?? {}}
            onChange={(patch) => update(item, patch)}
            openedAt={openedAt}
          />
        ))}
      </View>
    </Screen>
  );
}

function BulkRow({
  item,
  row,
  leftover,
  alreadyOffered,
  recommended,
  cookedAt,
  errors,
  onChange,
  openedAt,
}: {
  item: MenuItem;
  row: Row;
  leftover: number;
  alreadyOffered: boolean;
  recommended: number | null;
  cookedAt: Date | null;
  errors: RowErrors;
  onChange: (patch: Partial<Row>) => void;
  openedAt: number;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [priceCapped, setPriceCapped] = useState(false);
  const price = /^\d{1,8}$/.test(row.price) ? Number(row.price) : null;
  const selectedPercent = CHIP_PERCENTS.find(
    (percent) => price !== null && price === priceForDiscount(item.normal_price, percent),
  );
  const consumeBy = cookedAt ? consumeByFrom(cookedAt, item.shelf_life_hours) : null;
  const recommendedPercent = CHIP_PERCENTS.find((percent) => percent === recommended);
  return (
    <Card testID={`bulk-row-${item.id}`}>
      <View style={styles.card}>
        <View style={styles.head}>
          <PhotoThumb
            variant="thumb"
            path={item.photo_path}
            label={item.name}
            category={item.category}
          />
          <View style={styles.flex}>
            <AppText variant="titleMd" numberOfLines={2}>
              {item.name}
            </AppText>
            <AppText variant="labelSm" color="success">
              {t('bulkListing.leftover', { count: leftover })}
            </AppText>
            {alreadyOffered ? (
              <StatusChip label={t('bulkListing.alreadyOffered')} tone="neutral" icon="tag" />
            ) : null}
          </View>
          <Switch
            label={t('bulkListing.includeA11y', { name: item.name })}
            labelHidden
            value={row.include}
            onValueChange={(include) => onChange({ include })}
            testID={`bulk-include-${item.id}`}
          />
        </View>
        {row.include ? (
          <>
            <View style={styles.group}>
              <AppText variant="labelMd">{t('createListing.step2')}</AppText>
              <Stepper
                label={t('createListing.step2')}
                value={Math.min(row.quantity, leftover)}
                onChange={(quantity) => onChange({ quantity })}
                min={1}
                max={leftover}
                testID={`bulk-quantity-${item.id}`}
              />
              {errors.quantity ? (
                <AppText variant="labelSm" color="danger" role="alert">
                  {t(errors.quantity, { max: leftover })}
                </AppText>
              ) : null}
            </View>
            <View style={styles.group}>
              <AppText variant="labelMd">{t('createListing.step3')}</AppText>
              <JellyRadio
                label={t('createListing.step3')}
                wrap
                options={CHIP_PERCENTS.map((percent) => {
                  const chipPrice = priceForDiscount(item.normal_price, percent);
                  return {
                    value: String(percent),
                    label: t('createListing.chipPercent', { percent }),
                    accessibilityLabel: t('createListing.chipA11y', {
                      percent,
                      price: formatRupiah(chipPrice),
                    }),
                  };
                })}
                value={selectedPercent === undefined ? null : String(selectedPercent)}
                onChange={(next) =>
                  onChange({ price: String(priceForDiscount(item.normal_price, Number(next))) })
                }
              />
              {recommendedPercent !== undefined ? (
                <Badge
                  label={t('createListing.recommendedPercent', { percent: recommendedPercent })}
                  tone="discount"
                />
              ) : null}
              <TextField
                label={t('createListing.priceLabel')}
                placeholder={t('createListing.pricePlaceholder')}
                prefix="Rp"
                value={groupDigitsInput(row.price)}
                onChangeText={(text) => {
                  const next = discountPriceInput(text, item.normal_price);
                  setPriceCapped(next === null);
                  if (next !== null) onChange({ price: next });
                }}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={PRICE_INPUT_MAX_LENGTH}
                helper={t('createListing.normalPrice', { price: formatRupiah(item.normal_price) })}
                error={
                  priceCapped
                    ? t('createListing.errors.priceTooHigh', {
                        normal: formatRupiah(item.normal_price),
                      })
                    : errors.discountPrice
                      ? t(errors.discountPrice, { normal: formatRupiah(item.normal_price) })
                      : undefined
                }
                testID={`bulk-price-${item.id}`}
              />
            </View>
            <View style={styles.group}>
              <AppText variant="labelMd">{t('createListing.step4')}</AppText>
              <View style={styles.times}>
                <View style={styles.time}>
                  <TextField
                    label={t('createListing.cookedAt')}
                    value={
                      row.cookedText ?? formatTime(new Date(openedAt).toISOString(), i18n.language)
                    }
                    onChangeText={(cookedText) => onChange({ cookedText })}
                    placeholder={t('createListing.clockPlaceholder')}
                    inputMode="numeric"
                    maxLength={5}
                    error={
                      errors.cookedAt || !cookedAt ? t('createListing.errors.cookedAt') : undefined
                    }
                  />
                </View>
                <View style={styles.time}>
                  <AppText variant="labelMd">{t('createListing.consumeBy')}</AppText>
                  {consumeBy ? <ConsumeByChip iso={consumeBy.toISOString()} /> : null}
                </View>
              </View>
              <JellyRadio
                label={t('createListing.step4')}
                wrap
                options={[
                  ...QUICK_DEADLINES.map(({ minutes, key }) => ({
                    value: String(minutes),
                    label: t(key),
                  })),
                  { value: 'custom', label: t('createListing.deadlineCustom') },
                ]}
                value={row.mode === null ? null : String(row.mode)}
                onChange={(next) => {
                  if (next === 'custom') {
                    onChange({
                      mode: 'custom',
                      deadline: deadlineFromClock(row.clock, currentTime()),
                    });
                    return;
                  }
                  const minutes = Number(next);
                  onChange({ mode: minutes, deadline: deadlineFromNow(minutes, currentTime()) });
                }}
              />
              {row.mode === 'custom' ? (
                <TextField
                  label={t('createListing.clock')}
                  value={row.clock}
                  onChangeText={(clock) =>
                    onChange({ clock, deadline: deadlineFromClock(clock, currentTime()) })
                  }
                  placeholder={t('createListing.clockPlaceholder')}
                  inputMode="numeric"
                  maxLength={5}
                />
              ) : null}
              {row.deadline ? (
                <AppText variant="labelMd" color="textMuted">
                  {t('createListing.deadlineHelper', {
                    time: formatTime(row.deadline.toISOString(), i18n.language),
                  })}
                </AppText>
              ) : null}
              {errors.deadline ? (
                <AppText variant="labelSm" color="danger" role="alert">
                  {t(errors.deadline)}
                </AppText>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2, alignItems: 'flex-start' },
  card: { gap: t.spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  group: { gap: t.spacing.sm },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  time: { flex: 1, minWidth: t.layout.gridCellMin / 2, gap: t.spacing.sm },
  dock: { gap: t.spacing.sm },
  dockRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
}));
