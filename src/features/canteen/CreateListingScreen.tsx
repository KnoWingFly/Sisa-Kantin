import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Loading, Screen, TextField, Title } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { ImageDropzone } from '@/features/photos/ImageDropzone';
import { AiDraftPanel } from './AiDraftPanel';
import { generateListingDraft } from './aiDraft';
import {
  releasePhoto,
  removeUploadedPhoto,
  uploadListingPhoto,
  type PreparedPhoto,
} from '@/features/photos/imageProcessing';
import { discountPercent, formatCount, formatDateTime, formatRupiah } from '@/lib/format';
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
/** Discounts the predictor can suggest (SPEC tiers). */
const SUGGESTED_PERCENTS = [20, 30, 40, 50] as const;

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
  const [clock, setClock] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // Set once the current photo has been uploaded (for the AI draft or at publish).
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  function changePhoto(next: PreparedPhoto | null) {
    // A replaced or removed photo's upload is no longer needed.
    if (uploadedPath) void removeUploadedPhoto(uploadedPath).catch(() => undefined);
    setUploadedPath(null);
    setPhoto(next);
  }

  async function ensureUploaded(): Promise<string> {
    if (uploadedPath) return uploadedPath;
    if (!photo || !canteenId) throw new Error('photo.errors.upload');
    const path = await uploadListingPhoto(canteenId, photo);
    setUploadedPath(path);
    return path;
  }
  const [errors, setErrors] = useState<Partial<Record<string, ListingFormErrorKey>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const items = menu.data?.filter((item) => item.is_active) ?? [];
  const selected = items.find((item) => item.id === menuItemId) ?? null;
  const suggestedPrice =
    selected && suggestedPercent !== null
      ? String(priceForDiscount(selected.normal_price, suggestedPercent))
      : '';
  const discountPrice = discountPriceInput ?? suggestedPrice;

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
    let uploadedNow: string | null = null;
    try {
      let photoPath = uploadedPath;
      if (!photoPath && photo && canteenId) {
        photoPath = uploadedNow = await uploadListingPhoto(canteenId, photo);
      }
      await createListing({ ...parsed.data, photoPath });
      releasePhoto(photo);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      router.replace('/canteen');
    } catch (error) {
      if (rpcErrorKey(error) === 'errors.NETWORK') {
        // The offer may have been created before the connection dropped, so keep
        // its photo; remember the upload so a retry doesn't upload it again.
        if (uploadedNow) setUploadedPath(uploadedNow);
        void queryClient.invalidateQueries({ queryKey: ['canteen'] });
        setSubmitError(t('createListing.checkDashboard'));
        return;
      }
      // Don't leave an unused photo behind when the listing was rejected.
      if (uploadedNow) void removeUploadedPhoto(uploadedNow).catch(() => undefined);
      const message = error instanceof Error ? error.message : '';
      setSubmitError(
        message === 'photo.errors.tooLarge' || message === 'photo.errors.upload'
          ? t(message)
          : rpcErrorText(t, error),
      );
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  const back = (
    <Button
      label={t('common.back')}
      variant="link"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/canteen'))}
    />
  );

  if (menu.isPending || logs.isPending) {
    return (
      <Screen width="form">
        <Loading />
      </Screen>
    );
  }
  if (menu.isError || logs.isError) {
    return (
      <Screen width="form">
        {back}
        <ErrorState
          message={rpcErrorText(t, menu.error ?? logs.error)}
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
        {back}
        <EmptyState title={t('menu.emptyTitle')} message={t('menu.emptyMessage')} />
      </Screen>
    );
  }

  const percent =
    selected && /^\d+$/.test(discountPrice)
      ? discountPercent(selected.normal_price, Number(discountPrice))
      : 0;

  return (
    <Screen width="form">
      {back}
      <Title subtitle={t('createListing.subtitle')}>{t('createListing.title')}</Title>

      <Text style={styles.label} nativeID="listing-item-label">
        {t('createListing.menuItem')}
      </Text>
      <View
        style={styles.chips}
        accessibilityRole="radiogroup"
        aria-labelledby="listing-item-label"
      >
        {items.map((item) => {
          const active = item.id === menuItemId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={t('createListing.menuItemA11y', {
                name: item.name,
                price: formatRupiah(item.normal_price),
              })}
              onPress={() => selectItem(item.id)}
              style={[styles.chip, active && styles.chipActive]}
              testID={`listing-item-${item.id}`}
            >
              <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{item.name}</Text>
            </Pressable>
          );
        })}
      </View>
      {errors.menuItemId ? <FieldError text={t(errors.menuItemId)} /> : null}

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
        <Text style={styles.muted} testID="listing-suggested-note">
          {t('createListing.suggestedDiscount', { percent: suggestedPercent })}
        </Text>
      ) : null}
      {percent > 0 ? (
        <Text style={styles.muted}>{t('listings.savePercent', { percent })}</Text>
      ) : null}

      <Text style={styles.label} nativeID="listing-deadline-label">
        {t('createListing.deadline')}
      </Text>
      <View style={styles.chips} role="group" aria-labelledby="listing-deadline-label">
        {QUICK_DEADLINES.map((minutes) => (
          <Pressable
            key={minutes}
            accessibilityRole="button"
            onPress={() => {
              setDeadline(deadlineFromNow(minutes, Date.now()));
              setClock('');
            }}
            style={styles.chip}
            testID={`listing-deadline-${minutes}`}
          >
            <Text style={styles.chipLabel}>
              {minutes < 60
                ? t('createListing.inMinutes', { minutes })
                : t('createListing.inHours', { count: minutes / 60 })}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextField
        label={t('createListing.clock')}
        value={clock}
        onChangeText={(text) => {
          setClock(text);
          setDeadline(deadlineFromClock(text, Date.now()));
        }}
        placeholder={t('createListing.clockPlaceholder')}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        error={errors.deadline ? t(errors.deadline) : undefined}
        testID="listing-clock"
      />
      {deadline ? (
        <Text style={styles.muted} testID="listing-deadline-preview">
          {t('createListing.deadlinePreview', {
            time: formatDateTime(deadline.toISOString(), i18n.language),
          })}
        </Text>
      ) : null}

      <TextField
        label={t('createListing.titleField')}
        value={title}
        onChangeText={setTitle}
        placeholder={selected?.name}
        maxLength={120}
        error={errors.title ? t(errors.title) : undefined}
      />
      <TextField
        label={t('createListing.description')}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={1000}
        error={errors.description ? t(errors.description) : undefined}
      />

      <Text style={styles.label}>{t('createListing.photo')}</Text>
      <ImageDropzone value={photo} onChange={changePhoto} disabled={submitting || aiBusy} />
      {photo ? (
        <AiDraftPanel
          ensureUploaded={ensureUploaded}
          generate={generateListingDraft}
          onDraft={(draft) => {
            setTitle(draft.name);
            // An empty AI description never wipes what the canteen typed.
            if (draft.description) setDescription(draft.description);
          }}
          onBusyChange={setAiBusy}
          disabled={submitting}
        />
      ) : null}

      {submitError ? <FieldError text={submitError} testID="listing-submit-error" /> : null}
      <Button
        label={t('createListing.submit')}
        onPress={() => void submit(Date.now())}
        loading={submitting}
        disabled={aiBusy}
        testID="listing-submit"
      />
    </Screen>
  );
}

function FieldError({ text, testID }: { text: string; testID?: string }) {
  const styles = useStyles();
  return (
    <Text style={styles.error} role="alert" testID={testID}>
      {text}
    </Text>
  );
}

const useStyles = makeStyles((t) => ({
  label: { ...t.type.label, color: t.colors.text },
  muted: { ...t.type.caption, color: t.colors.textMuted },
  error: { ...t.type.body, color: t.colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  chip: {
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  chipActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  chipLabel: { ...t.type.label, color: t.colors.text },
  chipLabelActive: { color: t.colors.onPrimary },
}));
