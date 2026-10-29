import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  PhotoThumb,
  PriceTag,
  Screen,
  ScreenHeader,
  TextField,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatCount, formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorKey, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { canteenKeys, createListing, fetchLogs, fetchMenu, todayJakarta } from './api';
import { priceForDiscount } from './predictions';
import {
  deadlineFromClock,
  deadlineFromNow,
  listingFormErrors,
  listingFormSchema,
  type ListingFormErrorKey,
} from './listingForm';

const QUICK_DEADLINES = [30, 60, 120, 180] as const;

/** Wall-clock time when the canteen presses Publish (kept out of render code). */
function currentTime(): number {
  return Date.now();
}
/** Discounts the predictor can suggest (SPEC tiers). */
const SUGGESTED_PERCENTS = [20, 30, 40, 50] as const;

/**
 * Buat penawaran: pick a menu item (its photo and description come with it), quantity, discount
 * price with a live "Hemat X%" preview, and the pickup deadline. There is no photo upload here;
 * photos belong to menu items. create_listing in the database validates everything again.
 */
export function CreateListingScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const params = useLocalSearchParams<{
    menuItemId?: string;
    quantity?: string;
    discountPercent?: string;
  }>();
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

  const [menuItemId, setMenuItemId] = useState<string>(
    typeof params.menuItemId === 'string' ? params.menuItemId : '',
  );
  const [quantity, setQuantity] = useState<string>(
    typeof params.quantity === 'string' ? params.quantity.replace(/\D/g, '') : '',
  );
  // null until the user types: until then the field shows the suggested price (if any).
  const [discountPriceInput, setDiscountPrice] = useState<string | null>(null);
  const suggestedPercent =
    SUGGESTED_PERCENTS.find((p) => String(p) === params.discountPercent) ?? null;
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [quickPick, setQuickPick] = useState<number | null>(null);
  const [clock, setClock] = useState('');
  const [title, setTitle] = useState('');
  // null until the canteen edits it: until then the menu item's description is used.
  const [descriptionInput, setDescription] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, ListingFormErrorKey>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const items = menu.data?.filter((item) => item.is_active) ?? [];
  const selected = items.find((item) => item.id === menuItemId) ?? null;
  const suggestedPrice =
    selected && suggestedPercent !== null
      ? String(priceForDiscount(selected.normal_price, suggestedPercent))
      : '';
  const discountPrice = discountPriceInput ?? suggestedPrice;
  const description = descriptionInput ?? selected?.description ?? '';

  function selectItem(id: string) {
    setMenuItemId(id);
    // Prefill with today's logged leftover when the field is still empty.
    const leftover = logs.data?.find((l) => l.menu_item_id === id)?.leftover;
    if (quantity === '' && leftover && leftover > 0) setQuantity(String(leftover));
  }

  /** `now` is taken in the press handler so the form logic itself stays pure. */
  // A ref, not state: two taps in one frame must not publish two offers.
  const submitInFlight = useRef(false);

  async function submit(now: number) {
    if (submitting || submitInFlight.current) return;
    setSubmitError(null);
    const parsed = listingFormSchema(selected?.normal_price ?? 0, now).safeParse({
      menuItemId,
      quantity,
      discountPrice,
      deadline: deadline ?? undefined,
      title,
      description,
    });
    if (!parsed.success) {
      setErrors(listingFormErrors(parsed.error));
      return;
    }
    setErrors({});
    submitInFlight.current = true;
    setSubmitting(true);
    try {
      await createListing(parsed.data);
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
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  // `now` is read when the button is pressed (event time), never during render.
  function publish() {
    void submit(currentTime());
  }

  const header = (
    <ScreenHeader title={t('createListing.title')} subtitle={t('createListing.subtitle')} back />
  );

  // Today's logs only prefill the quantity; if they fail to load, the form still works.
  if (menu.isPending || (logs.isPending && !logs.isError)) {
    return (
      <Screen width="form">
        {header}
        <Loading />
      </Screen>
    );
  }
  if (menu.isError) {
    return (
      <Screen width="form">
        {header}
        <ErrorState
          message={rpcErrorText(t, menu.error)}
          onRetry={() => {
            void menu.refetch();
            void logs.refetch();
          }}
        />
      </Screen>
    );
  }
  if (items.length === 0) {
    return (
      <Screen width="form">
        {header}
        <EmptyState
          icon="utensils"
          title={t('menu.emptyTitle')}
          message={t('menu.emptyMessage')}
          action={{ label: t('nav.menu'), onPress: () => router.navigate('/canteen/menu') }}
        />
      </Screen>
    );
  }

  const priceValid = selected !== null && /^\d+$/.test(discountPrice);

  return (
    <Screen
      width="form"
      footer={
        <View style={styles.footer}>
          {submitError ? (
            <AppText color="danger" role="alert" testID="listing-submit-error">
              {submitError}
            </AppText>
          ) : null}
          <Button
            label={t('createListing.submit')}
            icon="check"
            onPress={publish}
            loading={submitting}
            block
            testID="listing-submit"
          />
        </View>
      }
    >
      {header}

      <View style={styles.field}>
        <AppText variant="label" nativeID="listing-item-label">
          {t('createListing.menuItem')}
        </AppText>
        <View
          style={styles.chips}
          accessibilityRole="radiogroup"
          aria-labelledby="listing-item-label"
        >
          {items.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              role="radio"
              selected={item.id === menuItemId}
              accessibilityLabel={t('createListing.menuItemA11y', {
                name: item.name,
                price: formatRupiah(item.normal_price),
              })}
              onPress={() => selectItem(item.id)}
              testID={`listing-item-${item.id}`}
            />
          ))}
        </View>
        {errors.menuItemId ? (
          <AppText variant="caption" color="danger" role="alert">
            {t(errors.menuItemId)}
          </AppText>
        ) : null}
      </View>

      {selected ? (
        <Card testID="listing-selected">
          <View style={styles.selectedRow}>
            <PhotoThumb
              path={selected.photo_path}
              label={selected.name}
              category={selected.category}
              variant="thumb"
              testID="listing-selected-photo"
            />
            <View style={styles.flex}>
              <AppText variant="title3" numberOfLines={2}>
                {selected.name}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {t('createListing.normalPrice', { price: formatRupiah(selected.normal_price) })}
              </AppText>
            </View>
          </View>
          <View style={styles.noteRow}>
            <Icon name={selected.photo_path ? 'image' : 'info'} size="sm" color="textMuted" />
            <AppText variant="caption" color="textMuted" style={styles.flex}>
              {selected.photo_path
                ? t('createListing.photoFromMenu')
                : t('createListing.noPhotoHint')}
            </AppText>
          </View>
        </Card>
      ) : null}

      <TextField
        label={t('createListing.quantity')}
        value={quantity}
        onChangeText={(text) => setQuantity(text.replace(/\D/g, ''))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={5}
        error={
          errors.quantity
            ? t(errors.quantity, { max: formatCount(10000, i18n.language) })
            : undefined
        }
        testID="listing-quantity"
      />
      <TextField
        label={
          selected
            ? t('createListing.discountPriceWithNormal', {
                normal: formatRupiah(selected.normal_price),
              })
            : t('createListing.discountPrice')
        }
        value={discountPrice}
        onChangeText={(text) => setDiscountPrice(text.replace(/\D/g, ''))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={8}
        error={
          errors.discountPrice
            ? t(errors.discountPrice, { normal: formatRupiah(selected?.normal_price ?? 0) })
            : undefined
        }
        testID="listing-price"
      />
      {suggestedPercent !== null && discountPriceInput === null && selected ? (
        <AppText variant="caption" color="textMuted" testID="listing-suggested-note">
          {t('createListing.suggestedDiscount', { percent: suggestedPercent })}
        </AppText>
      ) : null}
      {priceValid && selected && Number(discountPrice) < selected.normal_price ? (
        <View style={styles.preview} testID="listing-price-preview">
          <PriceTag normalPrice={selected.normal_price} discountPrice={Number(discountPrice)} />
        </View>
      ) : null}

      <View style={styles.field}>
        <AppText variant="label" nativeID="listing-deadline-label">
          {t('createListing.deadline')}
        </AppText>
        <View style={styles.chips} role="group" aria-labelledby="listing-deadline-label">
          {QUICK_DEADLINES.map((minutes) => (
            <Chip
              key={minutes}
              icon="clock"
              label={
                minutes < 60
                  ? t('createListing.inMinutes', { minutes })
                  : t('createListing.inHours', { count: minutes / 60 })
              }
              selected={quickPick === minutes}
              onPress={() => {
                setDeadline(deadlineFromNow(minutes, Date.now()));
                setQuickPick(minutes);
                setClock('');
              }}
              testID={`listing-deadline-${minutes}`}
            />
          ))}
        </View>
      </View>
      <TextField
        label={t('createListing.clock')}
        value={clock}
        onChangeText={(text) => {
          setClock(text);
          setQuickPick(null);
          setDeadline(deadlineFromClock(text, Date.now()));
        }}
        placeholder={t('createListing.clockPlaceholder')}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        error={errors.deadline ? t(errors.deadline) : undefined}
        testID="listing-clock"
      />
      {deadline ? (
        <AppText color="textMuted" testID="listing-deadline-preview">
          {t('createListing.deadlinePreview', {
            time: formatDateTime(deadline.toISOString(), i18n.language),
          })}
        </AppText>
      ) : null}

      <TextField
        label={t('createListing.titleField')}
        value={title}
        onChangeText={setTitle}
        placeholder={selected?.name}
        maxLength={120}
        error={errors.title ? t(errors.title) : undefined}
        testID="listing-title"
      />
      <TextField
        label={t('createListing.description')}
        value={description}
        onChangeText={setDescription}
        helper={selected?.description ? t('createListing.descriptionFromMenu') : undefined}
        multiline
        maxLength={1000}
        error={errors.description ? t(errors.description) : undefined}
        testID="listing-description"
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  field: { gap: t.spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  selectedRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  preview: {
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentSoft,
  },
  footer: { gap: t.spacing.sm },
}));
