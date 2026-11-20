import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ConsumeByChip,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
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
import { useNow } from '@/hooks/useNow';
import {
  discountPercent,
  formatRupiah,
  formatTime,
  groupDigitsInput,
  PRICE_INPUT_MAX_LENGTH,
} from '@/lib/format';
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

/** Same ladder as the single composer: every common discount is one tap, deep ones included. */
const DISCOUNT_STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;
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
 * "Penawaran dari sisa": one card per menu item with leftover in today's log. A batch card sets the
 * discount and pickup deadline for every ticked item at once; each item still shows its own price,
 * cooked time and deadline, and everything is published in one transaction (create_listings_bulk),
 * so either all offers go live or none.
 */
export function BulkListingScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const date = todayJakarta();
  const nowMs = useNow(30_000);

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
  const [batchPercent, setBatchPercent] = useState<number | null>(null);
  const [batchMinutes, setBatchMinutes] = useState<number | null>(null);
  const [batchNote, setBatchNote] = useState<{ text: string; ok: boolean } | null>(null);
  /** Only folded rows are stored; a row is open until the canteen hides it. */
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const inFlight = useRef(false);

  const leftoverOf = new Map((logs.data ?? []).map((l) => [l.menu_item_id, l.leftover]));
  const offered = new Set((active.data ?? []).map((l) => l.menu_item_id));
  const items = (menu.data ?? []).filter(
    (item) => item.is_active && (leftoverOf.get(item.id) ?? 0) > 0,
  );

  function defaultRow(item: MenuItem): Row {
    return {
      // Items that already have an open offer start unticked to avoid duplicates.
      include: !offered.has(item.id),
      quantity: leftoverOf.get(item.id) ?? 1,
      price: '',
      deadline: null,
      mode: null,
      clock: '',
      cookedText: null,
    };
  }

  function rowOf(item: MenuItem): Row {
    return rows[item.id] ?? defaultRow(item);
  }

  function update(item: MenuItem, patch: Partial<Row>) {
    setRows((current) => ({
      ...current,
      [item.id]: { ...(current[item.id] ?? defaultRow(item)), ...patch },
    }));
    setErrors((current) => ({ ...current, [item.id]: {} }));
    setSubmitError(null);
    setBatchNote(null);
  }

  const cookedOf = (row: Row) =>
    row.cookedText === null ? new Date(openedAt) : cookedFromClock(row.cookedText, openedAt);
  const chosen = items.filter((item) => rowOf(item).include);
  const allIncluded = items.length > 0 && chosen.length === items.length;
  const overCap = chosen.length > MAX_BULK;
  const total = chosen.reduce((sum, item) => {
    const row = rowOf(item);
    return sum + (/^\d{1,8}$/.test(row.price) ? Number(row.price) * row.quantity : 0);
  }, 0);

  function toggleAll() {
    const target = !allIncluded;
    setRows((current) => {
      const next = { ...current };
      for (const item of items) {
        next[item.id] = { ...(current[item.id] ?? defaultRow(item)), include: target };
      }
      return next;
    });
    setErrors({});
    setSubmitError(null);
    setBatchNote(null);
  }

  function applyBatch() {
    if (chosen.length === 0 || (batchPercent === null && batchMinutes === null)) return;
    const now = currentTime();
    const next = { ...rows };
    let applied = 0;
    let skipped = 0;
    for (const item of chosen) {
      const row = rows[item.id] ?? defaultRow(item);
      const patch: Partial<Row> = {};
      let tooLate = false;
      if (batchMinutes !== null) {
        const cookedAt =
          row.cookedText === null ? new Date(openedAt) : cookedFromClock(row.cookedText, openedAt);
        const consumeBy = cookedAt ? consumeByFrom(cookedAt, item.shelf_life_hours) : null;
        const target = deadlineFromNow(batchMinutes, now);
        if (consumeBy !== null && target.getTime() > consumeBy.getTime()) {
          tooLate = true;
          skipped += 1;
        } else {
          patch.mode = batchMinutes;
          patch.deadline = target;
        }
      }
      if (batchPercent !== null) {
        patch.price = String(priceForDiscount(item.normal_price, batchPercent));
      }
      // A row only asked for a deadline that does not fit keeps its own values untouched.
      if (batchPercent === null && tooLate) continue;
      next[item.id] = { ...row, ...patch };
      applied += 1;
    }
    setRows(next);
    setErrors({});
    setSubmitError(null);

    const label = t(
      batchMinutes === 30
        ? 'createListing.deadline30'
        : batchMinutes === 60
          ? 'createListing.deadline60'
          : 'createListing.deadline120',
    );
    const parts: string[] = [];
    if (batchPercent !== null && batchMinutes !== null) {
      parts.push(
        t('bulkListing.batchAppliedBoth', {
          percent: batchPercent,
          label,
          count: applied,
        }),
      );
    } else if (batchPercent !== null) {
      parts.push(t('bulkListing.batchAppliedDiscount', { percent: batchPercent, count: applied }));
    } else if (batchMinutes !== null) {
      parts.push(t('bulkListing.batchAppliedDeadline', { label, count: applied }));
    }
    if (skipped > 0) parts.push(t('bulkListing.batchSkipped', { count: skipped }));
    setBatchNote({ text: parts.join(' '), ok: applied > 0 });
  }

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
      // A folded row would hide its own red fields, so any row that failed opens itself.
      setFolded((current) => {
        const next = { ...current };
        for (const id of Object.keys(nextErrors)) next[id] = false;
        return next;
      });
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

  const meta =
    items.length > 0
      ? t('bulkListing.meta', {
          count: items.length,
          portions: items.reduce((sum, item) => sum + (leftoverOf.get(item.id) ?? 0), 0),
        })
      : undefined;
  const header = (
    <PlainHeader title={t('bulkListing.title')} meta={meta} hint={t('bulkListing.hint')} back />
  );

  if (menu.isPending || logs.isPending) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body} aria-hidden>
          <Skeleton height={260} radius="lg" />
          <Skeleton height={180} radius="lg" />
          <Skeleton height={180} radius="lg" />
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
      {overCap ? (
        <AppText variant="labelMd" color="danger" role="alert">
          {t('bulkListing.tooMany', { max: MAX_BULK })}
        </AppText>
      ) : submitError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="bulk-error">
          {submitError}
        </AppText>
      ) : null}
      <View style={styles.dockRow}>
        <View style={styles.flex}>
          <AppText variant="labelSm" color="textMuted">
            {t('bulkListing.dockCount', { count: chosen.length })}
          </AppText>
          <AppText variant="titleLg" style={styles.tabular}>
            {formatRupiah(total)}
          </AppText>
        </View>
        <Button
          label={t('bulkListing.submit', { count: chosen.length })}
          icon="zap"
          onPress={() => void submit()}
          loading={submitting}
          disabled={chosen.length === 0 || overCap}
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
        <Card tone="soft" testID="bulk-batch">
          <View style={styles.batchHead}>
            <View style={styles.batchIcon}>
              <Icon name="sparkles" size="sm" color="primaryText" />
            </View>
            <View style={styles.flexGroup}>
              <AppText variant="titleMd">{t('bulkListing.batchTitle')}</AppText>
              <AppText variant="labelSm" color="textMuted">
                {t('bulkListing.batchHint')}
              </AppText>
            </View>
          </View>

          <View style={styles.batchGroup}>
            <AppText variant="labelSm" color="textMuted">
              {t('bulkListing.batchDiscount')}
            </AppText>
            <JellyRadio
              label={t('bulkListing.batchDiscount')}
              size="sm"
              wrap
              options={DISCOUNT_STEPS.map((percent) => ({
                value: String(percent),
                label: t('createListing.chipPercent', { percent }),
                accessibilityLabel: t('bulkListing.batchPercentA11y', { percent }),
              }))}
              value={batchPercent === null ? null : String(batchPercent)}
              onChange={(next) => {
                setBatchPercent(Number(next));
                setBatchNote(null);
              }}
              testID="bulk-batch-discount"
            />
          </View>

          <View style={styles.batchGroup}>
            <AppText variant="labelSm" color="textMuted">
              {t('bulkListing.batchDeadline')}
            </AppText>
            <JellyRadio
              label={t('bulkListing.batchDeadline')}
              size="sm"
              wrap
              options={QUICK_DEADLINES.map(({ minutes, key }) => ({
                value: String(minutes),
                label: t(key),
              }))}
              value={batchMinutes === null ? null : String(batchMinutes)}
              onChange={(next) => {
                setBatchMinutes(Number(next));
                setBatchNote(null);
              }}
              testID="bulk-batch-deadline"
            />
          </View>

          <View style={styles.batchFoot}>
            <Button
              label={t('bulkListing.batchApply', { count: chosen.length })}
              variant="secondary"
              size="compact"
              icon="check"
              disabled={
                chosen.length === 0 ||
                (batchPercent === null && batchMinutes === null) ||
                submitting
              }
              onPress={applyBatch}
              testID="bulk-apply"
            />
            <AppText
              variant="labelSm"
              color="textMuted"
              style={styles.flex}
              testID="bulk-selected-summary"
            >
              {t('bulkListing.selectedSummary', { count: chosen.length, total: items.length })}
            </AppText>
          </View>
          {batchNote ? (
            <AppText
              variant="labelSm"
              color={batchNote.ok ? 'success' : 'textMuted'}
              role="status"
              testID="bulk-batch-note"
            >
              {batchNote.text}
            </AppText>
          ) : null}
        </Card>

        <View style={styles.selectRow}>
          <AppText variant="labelSm" color="textMuted" style={styles.flex}>
            {t('bulkListing.toggleAllHint')}
          </AppText>
          <Button
            label={allIncluded ? t('bulkListing.clearAll') : t('bulkListing.selectAll')}
            variant="link"
            size="compact"
            onPress={toggleAll}
            testID="bulk-toggle-all"
          />
        </View>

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
            nowMs={nowMs}
            expanded={folded[item.id] !== true}
            onToggle={() =>
              setFolded((current) => ({ ...current, [item.id]: current[item.id] !== true }))
            }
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
  nowMs,
  expanded,
  onToggle,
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
  nowMs: number;
  expanded: boolean;
  onToggle: () => void;
  errors: RowErrors;
  onChange: (patch: Partial<Row>) => void;
  openedAt: number;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [priceCapped, setPriceCapped] = useState(false);
  const price = /^\d{1,8}$/.test(row.price) ? Number(row.price) : null;
  const selectedPercent = DISCOUNT_STEPS.find(
    (percent) => price !== null && price === priceForDiscount(item.normal_price, percent),
  );
  const consumeBy = cookedAt ? consumeByFrom(cookedAt, item.shelf_life_hours) : null;
  const recommendedPrice =
    recommended !== null && recommended > 0
      ? priceForDiscount(item.normal_price, recommended)
      : null;
  const percent =
    price !== null && price < item.normal_price ? discountPercent(item.normal_price, price) : null;
  const deadlineTime = row.deadline ? formatTime(row.deadline.toISOString(), i18n.language) : null;
  const summary = [
    t('bulkListing.summaryPortions', { count: row.quantity }),
    price !== null ? formatRupiah(price) : t('bulkListing.priceUnset'),
    deadlineTime
      ? t('createListing.deadlineBy', { time: deadlineTime })
      : t('bulkListing.deadlineUnset'),
  ].join(' · ');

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
          <View style={styles.headText}>
            <AppText variant="titleMd" numberOfLines={2} color={row.include ? 'text' : 'textMuted'}>
              {item.name}
            </AppText>
            <View style={styles.chips}>
              <StatusChip
                label={t('bulkListing.leftover', { count: leftover })}
                tone={row.include ? 'success' : 'neutral'}
              />
              {percent !== null && row.include ? (
                <StatusChip label={`-${percent}%`} tone="primary" icon="tag" />
              ) : null}
              {alreadyOffered ? (
                <StatusChip label={t('bulkListing.alreadyOffered')} tone="neutral" icon="tag" />
              ) : null}
            </View>
            <AppText variant="labelSm" color="textMuted">
              {t('createListing.normalPrice', { price: formatRupiah(item.normal_price) })}
            </AppText>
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
            <View style={styles.summaryBar}>
              <AppText variant="labelMd" style={[styles.flex, styles.tabular]}>
                {summary}
              </AppText>
              <IconButton
                icon={expanded ? 'chevron-up' : 'chevron-down'}
                accessibilityLabel={t(expanded ? 'bulkListing.foldRow' : 'bulkListing.unfoldRow', {
                  name: item.name,
                })}
                onPress={onToggle}
                testID={`bulk-fold-${item.id}`}
              />
            </View>

            {expanded ? (
              <View style={styles.controls}>
                <View style={styles.controlGrid}>
                  <View style={styles.control}>
                    <AppText variant="labelMd">{t('bulkListing.portionLabel')}</AppText>
                    <Stepper
                      label={t('bulkListing.portionLabel')}
                      value={Math.min(row.quantity, leftover)}
                      onChange={(quantity) => onChange({ quantity })}
                      min={1}
                      max={leftover}
                      valueLabel={t('bulkListing.leftover', {
                        count: Math.min(row.quantity, leftover),
                      })}
                      testID={`bulk-quantity-${item.id}`}
                    />
                    {errors.quantity ? (
                      <AppText variant="labelSm" color="danger" role="alert">
                        {t(errors.quantity, { max: leftover })}
                      </AppText>
                    ) : null}
                  </View>

                  <View style={styles.control}>
                    <TextField
                      label={t('createListing.cookedAt')}
                      value={
                        row.cookedText ??
                        formatTime(new Date(openedAt).toISOString(), i18n.language)
                      }
                      onChangeText={(cookedText) => onChange({ cookedText })}
                      placeholder={t('createListing.clockPlaceholder')}
                      inputMode="numeric"
                      maxLength={5}
                      error={
                        errors.cookedAt || !cookedAt
                          ? t('createListing.errors.cookedAt')
                          : undefined
                      }
                      testID={`bulk-cooked-${item.id}`}
                    />
                  </View>

                  <View style={styles.control}>
                    <AppText variant="labelMd">{t('createListing.consumeBy')}</AppText>
                    {consumeBy ? (
                      <ConsumeByChip
                        iso={consumeBy.toISOString()}
                        testID={`bulk-consume-${item.id}`}
                      />
                    ) : (
                      <AppText variant="labelSm" color="textMuted">
                        {t('createListing.consumeByPending')}
                      </AppText>
                    )}
                  </View>
                </View>

                <View style={styles.controlFull}>
                  <AppText variant="labelMd">{t('createListing.discountLabel')}</AppText>
                  <JellyRadio
                    label={t('createListing.discountLabel')}
                    size="sm"
                    wrap
                    options={DISCOUNT_STEPS.map((step) => {
                      const stepPrice = priceForDiscount(item.normal_price, step);
                      return {
                        value: String(step),
                        label: t('createListing.chipPercent', { percent: step }),
                        accessibilityLabel: t('createListing.priceOptionA11y', {
                          percent: step,
                          price: formatRupiah(stepPrice),
                        }),
                        disabled: stepPrice <= 0,
                        testID: `bulk-chip-${item.id}-${step}`,
                      };
                    })}
                    value={selectedPercent === undefined ? null : String(selectedPercent)}
                    onChange={(next) =>
                      onChange({
                        price: String(priceForDiscount(item.normal_price, Number(next))),
                      })
                    }
                    testID={`bulk-discount-${item.id}`}
                  />
                  {recommendedPrice !== null && recommended !== null ? (
                    <Button
                      label={t('createListing.recommendation', { percent: recommended })}
                      icon="sparkles"
                      variant="link"
                      size="compact"
                      onPress={() => onChange({ price: String(recommendedPrice) })}
                      testID={`bulk-use-recommendation-${item.id}`}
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
                    helper={t('createListing.normalPrice', {
                      price: formatRupiah(item.normal_price),
                    })}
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

                <View style={styles.controlFull}>
                  <AppText variant="labelMd">{t('createListing.step4')}</AppText>
                  <JellyRadio
                    label={t('createListing.step4')}
                    wrap
                    options={[
                      ...QUICK_DEADLINES.map(({ minutes, key }) => {
                        const target = deadlineFromNow(minutes, nowMs);
                        const targetTime = formatTime(target.toISOString(), i18n.language);
                        const tooLate =
                          consumeBy !== null && target.getTime() > consumeBy.getTime();
                        return {
                          value: String(minutes),
                          label: t(key),
                          accessibilityLabel: tooLate
                            ? `${t(key)}, ${t('createListing.deadlineTooLate')}`
                            : t('createListing.deadlineBy', { time: targetTime }),
                          disabled: tooLate,
                          testID: `bulk-deadline-${item.id}-${minutes}`,
                        };
                      }),
                      {
                        value: 'custom',
                        label: t('createListing.deadlineCustom'),
                        testID: `bulk-deadline-${item.id}-custom`,
                      },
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
                      onChange({
                        mode: minutes,
                        deadline: deadlineFromNow(minutes, currentTime()),
                      });
                    }}
                    testID={`bulk-deadlines-${item.id}`}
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
                  {deadlineTime ? (
                    <AppText variant="labelSm" color="textMuted">
                      {t('createListing.deadlineHelper', { time: deadlineTime })}
                    </AppText>
                  ) : null}
                  {errors.deadline ? (
                    <AppText variant="labelSm" color="danger" role="alert">
                      {t(errors.deadline)}
                    </AppText>
                  ) : null}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.offRow}>
            <Icon name="minus-circle" size="sm" color="textMuted" />
            <AppText variant="labelSm" color="textMuted">
              {t('bulkListing.excludedNote')}
            </AppText>
          </View>
        )}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  flex: { flex: 1, minWidth: 0 },
  flexGroup: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  batchHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  batchIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  batchGroup: { gap: t.spacing.sm },
  batchFoot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.xs,
  },
  card: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  headText: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: t.spacing.xs / 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.xs },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingLeft: t.spacing.md,
    paddingRight: t.spacing.xs,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  controls: { gap: t.spacing.lg },
  controlGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  control: { flex: 1, minWidth: t.layout.gridCellMin / 2, gap: t.spacing.sm },
  controlFull: { gap: t.spacing.sm },
  offRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  dock: { gap: t.spacing.sm },
  dockRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
}));
