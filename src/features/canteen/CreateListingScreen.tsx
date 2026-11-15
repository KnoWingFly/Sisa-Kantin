import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  ConsumeByChip,
  EmptyState,
  ErrorState,
  Icon,
  JellyRadio,
  ListingCard,
  PhotoThumb,
  PressableScale,
  PriceTag,
  Screen,
  Skeleton,
  Stepper,
  TextField,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import {
  discountPercent,
  formatCount,
  formatRupiah,
  formatTime,
  groupDigitsInput,
  PRICE_INPUT_MAX_LENGTH,
} from '@/lib/format';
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
  discountPriceInput,
  cookedFromClock,
  deadlineFromClock,
  deadlineFromNow,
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
const NO_LOG_MAX = 99;

/** Wall-clock time when the canteen presses a button (kept out of render code). */
function currentTime(): number {
  return Date.now();
}

type DeadlineMode = number | 'custom' | null;

/**
 * Buat penawaran (DESIGN.md section 11, screen 11): four numbered sections, a live preview with
 * the real ListingCard and a sticky dock. No photo upload: the menu item's photo and description
 * are used. create_listing validates everything again in the database.
 */
export function CreateListingScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const wide = useBreakpoint().breakpoint === 'desktop';
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const params = useLocalSearchParams<{ menuItemId?: string; discountPercent?: string }>();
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

  const [menuItemId, setMenuItemId] = useState<string>(
    typeof params.menuItemId === 'string' ? params.menuItemId : '',
  );
  const [quantityInput, setQuantity] = useState<number | null>(null);
  // null until the canteen picks a chip or types: until then the price from the Prediksi link (if any).
  const [priceInput, setPriceInput] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [mode, setMode] = useState<DeadlineMode>(null);
  const [clock, setClock] = useState('');
  const [errors, setErrors] = useState<Partial<Record<string, ListingFormErrorKey>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [priceCapped, setPriceCapped] = useState(false);
  // "Dimasak pukul": null means "now" (the time the screen opened) until the canteen types a time.
  const [openedAt] = useState(currentTime);
  const [cookedText, setCookedText] = useState<string | null>(null);
  // A ref, not state: two taps in one frame must not publish two offers.
  const inFlight = useRef(false);

  const items = menu.data?.filter((item) => item.is_active) ?? [];
  const selected = items.find((item) => item.id === menuItemId) ?? null;
  const leftoverOf = (id: string): number | null =>
    logs.data?.find((l) => l.menu_item_id === id)?.leftover ?? null;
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
  const recommendedPercent = CHIP_PERCENTS.find((percent) => percent === recommended);
  const linkedPercent = Number(params.discountPercent);
  const linkedPrice =
    selected !== null && params.menuItemId === selected.id && Number.isInteger(linkedPercent)
      ? String(priceForDiscount(selected.normal_price, linkedPercent))
      : '';
  const priceText = priceInput ?? linkedPrice;
  const price = /^\d{1,8}$/.test(priceText) ? Number(priceText) : null;
  const normal = selected?.normal_price ?? 0;
  const selectedPercent = CHIP_PERCENTS.find(
    (percent) => price !== null && price === priceForDiscount(normal, percent),
  );
  const savingsPercent = price !== null && selected ? discountPercent(normal, price) : 0;
  const cookedAt = cookedText === null ? new Date(openedAt) : cookedFromClock(cookedText, openedAt);
  const consumeBy =
    selected && cookedAt ? consumeByFrom(cookedAt, selected.shelf_life_hours) : null;

  function selectItem(item: MenuItem) {
    setMenuItemId(item.id);
    setQuantity(null);
    setPriceInput(null);
    setErrors({});
  }

  function pickQuick(minutes: number) {
    setMode(minutes);
    setDeadline(deadlineFromNow(minutes, currentTime()));
  }

  function changeClock(text: string) {
    setClock(text);
    setDeadline(deadlineFromClock(text, currentTime()));
  }

  async function submit(now: number) {
    if (submitting || inFlight.current || !selected) return;
    setSubmitError(null);
    if (!cookedAt || !consumeBy) {
      setErrors({ cookedAt: 'createListing.errors.cookedAt' });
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
      setErrors(listingFormErrors(parsed.error));
      return;
    }
    setErrors({});
    inFlight.current = true;
    setSubmitting(true);
    try {
      await createListing({ ...parsed.data, cookedAt, consumeBy });
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      router.replace('/canteen');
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
          <Skeleton height={200} radius="md" />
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

  const total = price !== null ? quantity * price : 0;
  const footer = (
    <View style={styles.dock}>
      {submitError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="listing-submit-error">
          {submitError}
        </AppText>
      ) : null}
      <View style={styles.dockRow}>
        <View style={styles.dockText}>
          <AppText variant="labelSm" color="textMuted">
            {t('createListing.dockTotal')}
          </AppText>
          <AppText variant="titleLg" testID="listing-total">
            {formatRupiah(total)}
          </AppText>
        </View>
        <Button
          label={t('createListing.submit')}
          icon="zap"
          onPress={() => void submit(currentTime())}
          loading={submitting}
          disabled={!selected}
          testID="listing-submit"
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
      testID="create-listing"
    >
      {header}
      <View style={[styles.body, wide ? styles.bodyWide : null]}>
        <View style={[styles.col, wide ? styles.colMain : null]}>
          <Section number={1} title={t('createListing.step1')} card={false}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cards}
            >
              {items.map((item) => {
                const isSelected = item.id === menuItemId;
                const left = leftoverOf(item.id);
                return (
                  <PressableScale
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={t('createListing.menuItemA11y', {
                      name: item.name,
                      price: formatRupiah(item.normal_price),
                    })}
                    onPress={() => selectItem(item)}
                    style={[styles.menuCard, isSelected ? styles.menuCardSelected : null]}
                    testID={`listing-item-${item.id}`}
                  >
                    <PhotoThumb
                      path={item.photo_path}
                      label={item.name}
                      category={item.category}
                      style={styles.menuPhoto}
                    />
                    {isSelected ? (
                      <View style={styles.check}>
                        <Icon name="check" size="sm" color="onPrimary" />
                      </View>
                    ) : null}
                    <View style={styles.priceBadge} aria-hidden>
                      <AppText variant="captionXs" color="onHero">
                        {t('createListing.originalPrice', {
                          price: formatRupiah(item.normal_price),
                        })}
                      </AppText>
                    </View>
                    <AppText variant="titleMd" numberOfLines={2}>
                      {item.name}
                    </AppText>
                    {left !== null ? (
                      <AppText variant="labelSm" color="success">
                        {t('createListing.leftoverToday', {
                          count: left,
                          value: formatCount(left, i18n.language),
                        })}
                      </AppText>
                    ) : null}
                  </PressableScale>
                );
              })}
            </ScrollView>
            {errors.menuItemId ? (
              <AppText variant="labelSm" color="danger" role="alert">
                {t(errors.menuItemId)}
              </AppText>
            ) : null}
          </Section>

          <Section
            number={2}
            title={t('createListing.step2')}
            caption={
              leftover !== null && leftover > 0
                ? t('createListing.maxToday', { count: leftover })
                : undefined
            }
          >
            <Stepper
              large={{ unit: t('createListing.unit') }}
              label={t('createListing.step2')}
              value={quantity}
              min={1}
              max={maxQuantity}
              onChange={setQuantity}
              testID="listing-quantity"
            />
            {errors.quantity ? (
              <AppText variant="labelSm" color="danger" role="alert">
                {t(errors.quantity, { max: maxQuantity })}
              </AppText>
            ) : null}
          </Section>

          <Section number={3} title={t('createListing.step3')}>
            {selected ? (
              <>
                <JellyRadio
                  label={t('createListing.step3')}
                  wrap
                  options={CHIP_PERCENTS.map((percent) => {
                    const chipPrice = priceForDiscount(normal, percent);
                    return {
                      value: String(percent),
                      label: t('createListing.chipPercent', { percent }),
                      accessibilityLabel: t('createListing.chipA11y', {
                        percent,
                        price: formatRupiah(chipPrice),
                      }),
                      testID: `listing-chip-${percent}`,
                    };
                  })}
                  value={selectedPercent === undefined ? null : String(selectedPercent)}
                  onChange={(next) => {
                    setPriceInput(String(priceForDiscount(normal, Number(next))));
                    setErrors({});
                  }}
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
                  value={groupDigitsInput(priceText)}
                  onChangeText={(text) => {
                    const next = discountPriceInput(text, normal);
                    setPriceCapped(next === null);
                    if (next !== null) setPriceInput(next);
                  }}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={PRICE_INPUT_MAX_LENGTH}
                  helper={t('createListing.normalPrice', { price: formatRupiah(normal) })}
                  error={
                    priceCapped
                      ? t('createListing.errors.priceTooHigh', { normal: formatRupiah(normal) })
                      : errors.discountPrice
                        ? t(errors.discountPrice, { normal: formatRupiah(normal) })
                        : undefined
                  }
                  testID="listing-price"
                />
                {price !== null && price < normal ? (
                  <View style={styles.preview}>
                    <PriceTag normalPrice={normal} discountPrice={price} hideBadge />
                    <Badge
                      label={t('createListing.savings', { percent: savingsPercent })}
                      tone="success"
                    />
                  </View>
                ) : null}
              </>
            ) : (
              <AppText color="textMuted">{t('createListing.errors.menuItem')}</AppText>
            )}
          </Section>

          <Section number={4} title={t('createListing.step4')}>
            <View style={styles.timesRow}>
              <View style={styles.timeField}>
                <TextField
                  label={t('createListing.cookedAt')}
                  value={cookedText ?? formatTime(new Date(openedAt).toISOString(), i18n.language)}
                  onChangeText={setCookedText}
                  placeholder={t('createListing.clockPlaceholder')}
                  inputMode="numeric"
                  maxLength={5}
                  error={
                    errors.cookedAt || (cookedText !== null && !cookedAt)
                      ? t('createListing.errors.cookedAt')
                      : undefined
                  }
                  testID="listing-cooked-at"
                />
              </View>
              <View style={styles.timeField}>
                <AppText variant="labelMd">{t('createListing.consumeBy')}</AppText>
                {consumeBy ? (
                  <ConsumeByChip iso={consumeBy.toISOString()} testID="listing-consume-by" />
                ) : (
                  <AppText color="textMuted">{t('createListing.consumeByPending')}</AppText>
                )}
              </View>
            </View>
            {selected ? (
              <AppText variant="labelSm" color="textMuted">
                {t('createListing.consumeByHelper', { count: selected.shelf_life_hours })}
              </AppText>
            ) : null}
            <JellyRadio
              label={t('createListing.step4')}
              wrap
              options={[
                ...QUICK_DEADLINES.map(({ minutes, key }) => ({
                  value: String(minutes),
                  label: t(key),
                  testID: `listing-deadline-${minutes}`,
                })),
                {
                  value: 'custom',
                  label: t('createListing.deadlineCustom'),
                  testID: 'listing-deadline-custom',
                },
              ]}
              value={mode === null ? null : String(mode)}
              onChange={(next) => {
                if (next === 'custom') {
                  setMode('custom');
                  setDeadline(deadlineFromClock(clock, currentTime()));
                  return;
                }
                pickQuick(Number(next));
              }}
            />
            {mode === 'custom' ? (
              <TextField
                label={t('createListing.clock')}
                value={clock}
                onChangeText={changeClock}
                placeholder={t('createListing.clockPlaceholder')}
                inputMode="numeric"
                maxLength={5}
                testID="listing-clock"
              />
            ) : null}
            {deadline ? (
              <AppText variant="labelMd" color="textMuted" testID="listing-deadline-helper">
                {t('createListing.deadlineHelper', {
                  time: formatTime(deadline.toISOString(), i18n.language),
                })}
              </AppText>
            ) : null}
            {errors.deadline ? (
              <AppText variant="labelSm" color="danger" role="alert">
                {t(errors.deadline)}
              </AppText>
            ) : null}
          </Section>
        </View>

        <View style={[styles.col, wide ? styles.colSide : null]}>
          {selected && price !== null && price < normal ? (
            <View style={styles.section}>
              <AppText variant="titleMd" role="heading" aria-level={2}>
                {t('createListing.previewTitle')}
              </AppText>
              <ListingCard
                title={selected.name}
                canteenName={canteen.data?.name ?? ''}
                location={canteen.data?.location}
                photoPath={selected.photo_path}
                category={selected.category}
                normalPrice={normal}
                discountPrice={price}
                deadline={deadline?.toISOString()}
                consumeBy={consumeBy?.toISOString()}
                available={quantity}
              />
            </View>
          ) : wide ? (
            <View style={styles.section}>
              <AppText variant="titleMd" role="heading" aria-level={2}>
                {t('createListing.previewTitle')}
              </AppText>
              <Card tone="soft">
                <AppText variant="body" color="textMuted">
                  {t('createListing.previewEmpty')}
                </AppText>
              </Card>
            </View>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

function Section({
  number,
  title,
  caption,
  card = true,
  children,
}: {
  number: number;
  title: string;
  caption?: string;
  card?: boolean;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHead}>
        <View style={styles.number}>
          <AppText variant="labelMd" color="onPrimary">
            {number}
          </AppText>
        </View>
        <AppText variant="titleLg" role="heading" aria-level={2} style={styles.sectionTitle}>
          {title}
        </AppText>
        {caption ? (
          <AppText variant="labelSm" color="textMuted">
            {caption}
          </AppText>
        ) : null}
      </View>
      {card ? <Card style={styles.section}>{children}</Card> : children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  col: { gap: t.spacing.xl },
  colMain: { flex: 1.3, minWidth: 0 },
  colSide: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
  sectionWrap: { gap: t.spacing.md },
  section: { gap: t.spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  sectionTitle: { flex: 1, minWidth: 0 },
  number: {
    width: t.layout.chipHeight - t.spacing.sm,
    height: t.layout.chipHeight - t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cards: { gap: t.spacing.md },
  menuCard: {
    width: t.layout.menuCardWidth,
    gap: t.spacing.xs,
    padding: t.spacing.sm,
    borderRadius: t.radius.card,
    borderWidth: t.layout.focusRingWidth,
    borderColor: 'transparent',
    backgroundColor: t.colors.surface,
  },
  menuCardSelected: { borderColor: t.colors.primaryBright },
  menuPhoto: { width: '100%' },
  check: {
    position: 'absolute',
    top: t.spacing.md,
    right: t.spacing.md,
    width: t.layout.icon.xl - t.spacing.xs,
    height: t.layout.icon.xl - t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceBadge: {
    position: 'absolute',
    left: t.spacing.md,
    top: t.layout.menuCardWidth / 2 - t.spacing.huge / 2,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.scrim,
  },
  timesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  timeField: { flex: 1, minWidth: t.layout.gridCellMin / 2, gap: t.spacing.sm },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    flexWrap: 'wrap',
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  dock: { gap: t.spacing.sm },
  dockRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  dockText: { flex: 1, minWidth: 0 },
}));
