import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ScrollViewInstance } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  Icon,
  ListingCard,
  PhotoThumb,
  PopOnChange,
  PressableScale,
  Screen,
  Skeleton,
  useMotionEnabled,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatRupiah, formatTime, groupDigitsInput } from '@/lib/format';
import { rpcErrorKey, rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  createListing,
  fetchCanteen,
  fetchLogs,
  fetchMenu,
  fetchStoredPredictions,
  todayJakarta,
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
import { MenuStep } from './create/MenuStep';
import { OfferPreviewSheet } from './create/OfferPreviewSheet';
import { PriceStep } from './create/PriceStep';
import { QuantityStep } from './create/QuantityStep';
import { StepCard } from './create/StepCard';
import { StepRail } from './create/StepRail';
import { TimeStep } from './create/TimeStep';

const NO_LOG_MAX = 99;
const STEPS = 4;

/** Wall-clock time when the canteen presses a button (kept out of render code). */
function currentTime(): number {
  return Date.now();
}

/**
 * Buat penawaran as a guided composer (direction: Etalase): one decision at a time, a live
 * summary in the dock, and the real student card available as a preview. The fields, defaults,
 * schema and create_listing call are the same as before; only the staging changed.
 */
export function CreateListingScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const motionEnabled = useMotionEnabled();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const params = useLocalSearchParams<{ menuItemId?: string; discountPercent?: string }>();
  const date = todayJakarta();
  const scrollRef = useRef<ScrollViewInstance>(null);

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
  const canteen = useQuery({
    queryKey: canteenKeys.info,
    queryFn: () => fetchCanteen(canteenId as string),
    enabled: canteenId !== null,
  });
  const stored = useQuery({
    queryKey: canteenKeys.stored,
    queryFn: fetchStoredPredictions,
    enabled: canteenId !== null,
  });

  const [step, setStep] = useState(1);
  const [menuItemId, setMenuItemId] = useState<string>(
    typeof params.menuItemId === 'string' ? params.menuItemId : '',
  );
  const [quantityInput, setQuantity] = useState<number | null>(null);
  // null until the canteen picks a chip or types: until then the price from the Prediksi link (if any).
  const [priceInput, setPriceInput] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [mode, setMode] = useState<number | 'custom' | null>(null);
  const [clock, setClock] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, ListingFormErrorKey>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [priceCapped, setPriceCapped] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // "Dimasak pukul": null means "now" (the time the screen opened) until the canteen types a time.
  const [openedAt] = useState(currentTime);
  const [cookedText, setCookedText] = useState<string | null>(null);
  // A ref, not state: two taps in one frame must not publish two offers.
  const inFlight = useRef(false);

  const items = menu.data?.filter((item) => item.is_active) ?? [];
  const selected = items.find((item) => item.id === menuItemId) ?? null;
  const leftoverOf = (id: string): number | null =>
    logs.data?.find((log) => log.menu_item_id === id)?.leftover ?? null;
  const leftover = selected ? leftoverOf(selected.id) : null;
  const maxQuantity = leftover !== null && leftover > 0 ? leftover : NO_LOG_MAX;
  const quantity = Math.min(
    quantityInput ?? (leftover !== null && leftover > 0 ? leftover : 1),
    maxQuantity,
  );

  const recommended =
    selected !== null
      ? (stored.data?.find((p) => p.menu_item_id === selected.id)?.suggested_discount_percent ??
        null)
      : null;
  const linkedPercent = Number(params.discountPercent);
  const linkedPrice =
    selected !== null && params.menuItemId === selected.id && Number.isInteger(linkedPercent)
      ? String(priceForDiscount(selected.normal_price, linkedPercent))
      : '';
  const priceText = priceInput ?? linkedPrice;
  const price = /^\d{1,8}$/.test(priceText) ? Number(priceText) : null;
  const normal = selected?.normal_price ?? 0;
  const cookedAt = cookedText === null ? new Date(openedAt) : cookedFromClock(cookedText, openedAt);
  const consumeBy =
    selected && cookedAt ? consumeByFrom(cookedAt, selected.shelf_life_hours) : null;
  const total = price !== null ? quantity * price : 0;
  const canPreview = selected !== null && price !== null && price < normal;

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: motionEnabled });
  }, [step, motionEnabled]);

  function clearError(field: string) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function selectItem(item: MenuItem) {
    setMenuItemId(item.id);
    setQuantity(null);
    setPriceInput(null);
    setPriceCapped(false);
    setErrors({});
  }

  function applyPercent(percent: number) {
    setPriceInput(String(priceForDiscount(normal, percent)));
    setPriceCapped(false);
    clearError('discountPrice');
  }

  function applyRecommendation() {
    if (recommended === null || recommended <= 0) return;
    setPriceInput(String(priceForDiscount(normal, recommended)));
    setPriceCapped(false);
    clearError('discountPrice');
  }

  function changePrice(text: string) {
    const next = discountPriceInput(text, normal);
    setPriceCapped(next === null);
    if (next !== null) {
      setPriceInput(next);
      clearError('discountPrice');
    }
  }

  function pickQuick(minutes: number) {
    setMode(minutes);
    setDeadline(deadlineFromNow(minutes, currentTime()));
    clearError('deadline');
  }

  function changeClock(text: string) {
    setClock(text);
    setDeadline(deadlineFromClock(text, currentTime()));
    clearError('deadline');
  }

  function pickCustom() {
    setMode('custom');
    setDeadline(deadlineFromClock(clock, currentTime()));
    clearError('deadline');
  }

  function next() {
    setSubmitError(null);
    if (step === 1) {
      if (!selected) {
        setErrors((previous) => ({
          ...previous,
          menuItemId: 'createListing.errors.menuItem',
        }));
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) {
        setErrors((previous) => ({ ...previous, quantity: 'createListing.errors.quantity' }));
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!selected || price === null || price <= 0) {
        setErrors((previous) => ({ ...previous, discountPrice: 'createListing.errors.price' }));
        return;
      }
      if (price >= normal) {
        setErrors((previous) => ({
          ...previous,
          discountPrice: 'createListing.errors.priceTooHigh',
        }));
        return;
      }
      setStep(4);
    }
  }

  function back() {
    setSubmitError(null);
    setStep((current) => Math.max(1, current - 1));
  }

  async function submit(now: number) {
    if (submitting || inFlight.current || !selected) return;
    setSubmitError(null);
    if (!cookedAt || !consumeBy) {
      setErrors((previous) => ({ ...previous, cookedAt: 'createListing.errors.cookedAt' }));
      setStep(4);
      return;
    }
    const parsed = listingFormSchema(selected.normal_price, now, consumeBy).safeParse({
      menuItemId: selected.id,
      quantity: String(quantity),
      discountPrice: priceText,
      deadline: deadline ?? undefined,
      title: '',
      description: selected.description ?? '',
    });
    if (!parsed.success) {
      const nextErrors = listingFormErrors(parsed.error);
      setErrors(nextErrors);
      const first = Object.keys(nextErrors)[0];
      const target =
        first === 'menuItemId' ? 1 : first === 'quantity' ? 2 : first === 'discountPrice' ? 3 : 4;
      setStep(target);
      return;
    }
    setErrors({});
    inFlight.current = true;
    setSubmitting(true);
    try {
      await createListing({ ...parsed.data, cookedAt, consumeBy });
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      router.replace('/canteen/offers');
    } catch (error) {
      if (rpcErrorKey(error) === 'errors.NETWORK') {
        // The offer may have been created before the connection dropped.
        void queryClient.invalidateQueries({ queryKey: ['canteen'] });
        setSubmitError(t('createListing.checkDashboard'));
        return;
      }
      setSubmitError(rpcErrorText(t, error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const header = <PlainHeader title={t('createListing.title')} back />;

  if (menu.isPending || (logs.isPending && !logs.isError)) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body} aria-hidden>
          <Skeleton height={20} width="40%" radius="pill" />
          <Skeleton height={240} radius="md" />
          <Skeleton height={120} radius="md" />
        </View>
      </Screen>
    );
  }
  if (menu.isError) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body}>
          <ErrorState
            message={rpcErrorText(t, menu.error)}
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
            icon="utensils"
            title={t('createListing.noMenuTitle')}
            message={t('createListing.noMenuMessage')}
            action={{ label: t('nav.menu'), onPress: () => router.navigate('/canteen/menu') }}
          />
        </View>
      </Screen>
    );
  }

  const priceError = priceCapped
    ? t('createListing.errors.priceTooHigh', { normal: formatRupiah(normal) })
    : errors.discountPrice
      ? t(errors.discountPrice, { normal: formatRupiah(normal) })
      : undefined;
  const cookedError =
    errors.cookedAt || (cookedText !== null && !cookedAt)
      ? t('createListing.errors.cookedAt')
      : undefined;
  const deadlineError = errors.deadline ? t(errors.deadline) : undefined;

  const deadlineIso = deadline?.toISOString();
  const previewCard = canPreview ? (
    <ListingCard
      title={selected.name}
      canteenName={canteen.data?.name ?? ''}
      location={canteen.data?.location}
      photoPath={selected.photo_path}
      category={selected.category}
      normalPrice={normal}
      discountPrice={price}
      deadline={deadlineIso}
      consumeBy={consumeBy?.toISOString()}
      available={quantity}
    />
  ) : null;

  const footer = (
    <View style={styles.dock}>
      {submitError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="listing-submit-error">
          {submitError}
        </AppText>
      ) : null}

      {step >= 2 && canPreview ? (
        <View style={styles.dockTotalRow}>
          <AppText variant="labelSm" color="textMuted">
            {t('createListing.dockTotal')}
          </AppText>
          <PopOnChange trigger={total} from={theme.motion.pulseScale} style={styles.dockTotalValue}>
            <AppText variant="titleLg" testID="listing-total" style={styles.tabular}>
              {formatRupiah(total)}
            </AppText>
          </PopOnChange>
        </View>
      ) : null}

      {!desktop && selected ? (
        <PressableScale
          accessibilityRole={canPreview ? 'button' : undefined}
          accessibilityLabel={t('createListing.preview')}
          accessibilityState={{ disabled: !canPreview }}
          disabled={!canPreview}
          onPress={() => setPreviewOpen(true)}
          style={styles.mini}
          testID="listing-preview"
        >
          <PhotoThumb
            variant="thumb"
            path={selected.photo_path}
            label={selected.name}
            category={selected.category}
            style={styles.miniPhoto}
          />
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={1}>
              {selected.name}
            </AppText>
            <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
              {t('createListing.summaryPortions', { value: quantity })} ·{' '}
              {price !== null ? formatRupiah(price) : t('createListing.previewEmpty')}
            </AppText>
          </View>
          <AppText variant="labelSm" color={canPreview ? 'primaryText' : 'textMuted'}>
            {t('createListing.preview')}
          </AppText>
          <Icon name="chevron-right" size="sm" color={canPreview ? 'primaryText' : 'textMuted'} />
        </PressableScale>
      ) : null}

      <View style={styles.dockRow}>
        {step > 1 ? (
          <View style={styles.dockBack}>
            <Button
              label={t('common.back')}
              variant="ghost"
              icon="arrow-left"
              onPress={back}
              disabled={submitting}
              testID="listing-step-back"
            />
          </View>
        ) : null}
        <View style={styles.flex}>
          {step < STEPS ? (
            <Button
              label={t('createListing.next')}
              icon="arrow-right"
              iconEnd
              onPress={next}
              block
              testID="listing-step-next"
            />
          ) : (
            <Button
              label={t('createListing.submit')}
              icon="zap"
              onPress={() => void submit(currentTime())}
              loading={submitting}
              disabled={!selected}
              block
              testID="listing-submit"
            />
          )}
        </View>
      </View>
    </View>
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={footer}
      cap={theme.layout.formWideWidth}
      scrollRef={scrollRef}
      testID="create-listing"
    >
      {header}
      <View style={[styles.body, desktop ? styles.bodyWide : null]}>
        <View style={[styles.col, desktop ? styles.colMain : null]}>
          <StepRail step={step} total={STEPS} testID="listing-step-rail" />
          <FadeRise key={step}>
            {step === 1 ? (
              <StepCard
                title={t('createListing.step1')}
                hint={t('createListing.step1Hint')}
                card={false}
              >
                <MenuStep
                  items={items}
                  selectedId={menuItemId}
                  leftoverOf={leftoverOf}
                  onSelect={selectItem}
                  error={errors.menuItemId ? t(errors.menuItemId) : undefined}
                />
              </StepCard>
            ) : null}
            {step === 2 ? (
              <StepCard title={t('createListing.step2')}>
                <QuantityStep
                  value={quantity}
                  max={maxQuantity}
                  leftover={leftover}
                  onChange={(value) => {
                    setQuantity(value);
                    clearError('quantity');
                  }}
                  error={errors.quantity ? t(errors.quantity, { max: maxQuantity }) : undefined}
                />
              </StepCard>
            ) : null}
            {step === 3 ? (
              <StepCard title={t('createListing.step3')}>
                <PriceStep
                  normalPrice={normal}
                  price={price}
                  priceText={groupDigitsInput(priceText)}
                  recommended={recommended}
                  onPercent={applyPercent}
                  onUseRecommendation={applyRecommendation}
                  onChangePriceText={changePrice}
                  error={priceError}
                />
              </StepCard>
            ) : null}
            {step === 4 ? (
              <StepCard title={t('createListing.step4')}>
                <TimeStep
                  cookedText={cookedText}
                  cookedDefault={formatTime(new Date(openedAt).toISOString(), i18n.language)}
                  cookedAt={cookedAt}
                  consumeBy={consumeBy}
                  shelfLifeHours={selected?.shelf_life_hours ?? null}
                  deadline={deadline}
                  mode={mode}
                  clock={clock}
                  onChangeCooked={(text) => {
                    setCookedText(text);
                    clearError('cookedAt');
                  }}
                  onPickQuick={pickQuick}
                  onPickCustom={pickCustom}
                  onChangeClock={changeClock}
                  cookedError={cookedError}
                  deadlineError={deadlineError}
                />
              </StepCard>
            ) : null}
          </FadeRise>
        </View>

        {desktop ? (
          <View style={[styles.col, styles.colSide]}>
            <View style={styles.previewWrap}>
              <AppText variant="titleMd" role="heading" aria-level={2}>
                {t('createListing.previewTitle')}
              </AppText>
              {previewCard ?? (
                <Card tone="soft">
                  <AppText variant="body" color="textMuted">
                    {t('createListing.previewEmpty')}
                  </AppText>
                </Card>
              )}
            </View>
            {canPreview ? (
              <Card style={styles.summary}>
                <AppText variant="labelSm" color="textMuted">
                  {t('createListing.summaryTitle')}
                </AppText>
                <SummaryRow
                  label={t('createListing.summaryUnitPrice', { price: formatRupiah(price) })}
                  value={`× ${quantity}`}
                />
                <SummaryRow
                  label={t('createListing.summaryDeadline')}
                  value={
                    deadline
                      ? formatTime(deadline.toISOString(), i18n.language)
                      : t('createListing.summaryNoDeadline')
                  }
                />
                <View style={styles.divider} />
                <SummaryRow
                  label={t('createListing.summaryTotal')}
                  value={formatRupiah(total)}
                  strong
                />
              </Card>
            ) : null}
          </View>
        ) : null}
      </View>

      {canPreview && selected ? (
        <OfferPreviewSheet
          visible={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={selected.name}
          canteenName={canteen.data?.name ?? ''}
          location={canteen.data?.location}
          photoPath={selected.photo_path}
          category={selected.category}
          normalPrice={normal}
          discountPrice={price}
          deadline={deadlineIso}
          consumeBy={consumeBy?.toISOString()}
          available={quantity}
        />
      ) : null}
    </Screen>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.summaryRow}>
      <AppText variant={strong ? 'titleMd' : 'labelMd'} color={strong ? 'text' : 'textMuted'}>
        {label}
      </AppText>
      <AppText variant={strong ? 'titleMd' : 'labelMd'} style={styles.tabular}>
        {value}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  col: { gap: t.spacing.xl },
  colMain: { flex: 1.3, minWidth: 0 },
  colSide: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
  flex: { flex: 1, minWidth: 0 },
  previewWrap: { gap: t.spacing.md },
  summary: { gap: t.spacing.sm },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  divider: { height: t.layout.hairline, backgroundColor: t.colors.border },
  tabular: { fontVariant: ['tabular-nums'] },
  dock: { gap: t.spacing.sm },
  dockTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  dockTotalValue: { alignSelf: 'flex-end' },
  dockRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  dockBack: { flexShrink: 0 },
  mini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  miniPhoto: { width: t.layout.thumbSm, height: t.layout.thumbSm },
}));
