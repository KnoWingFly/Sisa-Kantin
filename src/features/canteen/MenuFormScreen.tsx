import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ScrollViewInstance } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Dialog,
  ErrorState,
  Icon,
  IconButton,
  PopOnChange,
  Screen,
  Skeleton,
  Stepper,
  Switch,
  TextField,
  useMotionEnabled,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import {
  releasePhoto,
  uploadMenuPhoto,
  type PreparedPhoto,
} from '@/features/photos/imageProcessing';
import { groupDigitsInput, PRICE_INPUT_MAX_LENGTH } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  createMenuItem,
  fetchCategories,
  fetchMenuItem,
  updateMenuItem,
  type MenuItem,
  type MenuItemInput,
} from './api';
import { CategoryPicker, categoryLabel } from './CategoryPicker';
import type { MenuDraft } from './aiDraft';
import { MenuAiPanel } from './MenuAiPanel';
import { MenuPhotoField } from './MenuPhotoField';
import {
  MENU_DESCRIPTION_MAX,
  SHELF_LIFE_DEFAULT,
  SHELF_LIFE_MAX,
  SHELF_LIFE_MIN,
  matchCategoryId,
  parseMenuForm,
  type MenuFormErrorKey,
  type MenuFormField,
  type MenuFormInput,
} from './menuForm';
import { MenuPreviewCard } from './menu/MenuPreviewCard';

function isPhotoError(error: unknown): error is Error {
  return (
    error instanceof Error &&
    (error.message === 'photo.errors.upload' ||
      error.message === 'photo.errors.tooLarge' ||
      error.message === 'photo.errors.processing')
  );
}

/** Tambah menu (no `id` param) and Ubah menu (`id`): DESIGN.md section 11, screen 10. */
export function MenuFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const item = useQuery({
    queryKey: ['canteen', 'menu-item', id],
    queryFn: () => fetchMenuItem(id as string),
    enabled: id !== undefined,
  });
  const title = id ? t('menu.editTitle') : t('menu.addTitle');
  const styles = useStyles();

  if (id !== undefined && (item.isPending || item.isError)) {
    return (
      <Screen padded={false} safeTop={false}>
        <MenuFormTop
          title={title}
          dirty={false}
          onClose={() => (router.canGoBack() ? router.back() : router.replace('/canteen/menu'))}
        />
        <View style={styles.body}>
          {item.isPending ? (
            <>
              <Skeleton height={160} radius="md" />
              <Skeleton height={50} radius="md" />
            </>
          ) : (
            <ErrorState message={rpcErrorText(t, item.error)} onRetry={() => item.refetch()} />
          )}
        </View>
      </Screen>
    );
  }
  if (!canteenId) return null;
  // key: a different item starts a fresh form.
  return (
    <MenuForm key={id ?? 'new'} item={item.data ?? null} canteenId={canteenId} title={title} />
  );
}

function MenuFormTop({
  title,
  dirty,
  onClose,
}: {
  title: string;
  dirty: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  useDocumentTitle(title);
  return (
    <View style={[styles.top, { paddingTop: insets.top + theme.spacing.md }]}>
      <IconButton
        icon="x"
        tone="neutral"
        accessibilityLabel={t('common.close')}
        onPress={onClose}
      />
      <View style={styles.topTitleWrap}>
        <AppText variant="titleLg" role="heading" aria-level={1} style={styles.topTitle}>
          {title}
        </AppText>
        {dirty ? (
          <View style={styles.dirtyRow}>
            <View style={styles.dirtyDot} aria-hidden />
            <AppText variant="labelSm" color="textMuted">
              {t('menu.dirty')}
            </AppText>
          </View>
        ) : null}
      </View>
      <Button label={t('common.cancel')} variant="ghost" size="compact" onPress={onClose} />
    </View>
  );
}

const FIELD_ORDER: readonly MenuFormField[] = ['name', 'price', 'category', 'description'];

function MenuForm({
  item,
  canteenId,
  title,
}: {
  item: MenuItem | null;
  canteenId: string;
  title: string;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const wide = useBreakpoint().breakpoint === 'desktop';
  const motionEnabled = useMotionEnabled();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const bodyY = useRef(0);
  const columnY = useRef(0);
  const fieldY = useRef<Partial<Record<MenuFormField, number>>>({});
  const [form, setForm] = useState<MenuFormInput>({
    name: item?.name ?? '',
    price: item ? String(item.normal_price) : '',
    category: item?.category_id ?? '',
    shelfLifeHours: item?.shelf_life_hours ?? SHELF_LIFE_DEFAULT,
    description: item?.description ?? '',
    isActive: item?.is_active ?? true,
  });
  const [errors, setErrors] = useState<Partial<Record<MenuFormField, MenuFormErrorKey>>>({});
  const [discardOpen, setDiscardOpen] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(item?.photo_path ?? null);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // Path of the new photo once the AI panel has uploaded it; Save reuses it instead of
  // uploading again. Replacing or removing the photo clears it.
  const [draftPath, setDraftPath] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  // Replace shows the drop zone but keeps the saved photo until a new one is chosen.
  const [replacing, setReplacing] = useState(false);
  const categories = useQuery({ queryKey: canteenKeys.categories, queryFn: fetchCategories });

  const initialPhoto = item?.photo_path ?? null;
  const isDirty =
    photo !== null ||
    savedPath !== initialPhoto ||
    form.name !== (item?.name ?? '') ||
    form.price !== (item ? String(item.normal_price) : '') ||
    form.category !== (item?.category_id ?? '') ||
    form.shelfLifeHours !== (item?.shelf_life_hours ?? SHELF_LIFE_DEFAULT) ||
    form.description !== (item?.description ?? '') ||
    form.isActive !== (item?.is_active ?? true);

  const selectedCategory = categories.data?.find((category) => category.id === form.category);
  const categoryName = selectedCategory ? categoryLabel(t, selectedCategory) : '';

  function changePhoto(next: PreparedPhoto | null) {
    if (photo && photo !== next) releasePhoto(photo);
    setPhoto(next);
    // A different photo needs its own upload before the draft or Save can use it.
    setDraftPath(null);
  }

  /** Uploads the chosen photo once (the draft and Save share it) and returns its path. */
  async function ensureDraftPhoto(): Promise<string> {
    if (draftPath) return draftPath;
    if (photo) {
      const path = await uploadMenuPhoto(canteenId, photo);
      setDraftPath(path);
      return path;
    }
    if (savedPath) return savedPath;
    throw new Error('photo.errors.missing');
  }

  /** Copies a draft into the editable fields; returns false when no category matched. */
  function applyDraft(draft: MenuDraft): boolean {
    const categoryId = matchCategoryId(categories.data ?? [], draft.category, (category) =>
      categoryLabel(t, category),
    );
    setForm((current) => ({
      ...current,
      name: draft.name,
      description: draft.description,
      category: categoryId ?? '',
    }));
    setErrors((current) => ({
      ...current,
      name: undefined,
      description: undefined,
      category: undefined,
    }));
    return categoryId !== null;
  }

  function clearError(field: MenuFormField) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function scrollToFirstError(next: Partial<Record<MenuFormField, MenuFormErrorKey>>) {
    const offsets = FIELD_ORDER.map((field) =>
      next[field] ? fieldY.current[field] : undefined,
    ).filter((offset): offset is number => typeof offset === 'number');
    if (offsets.length === 0) return;
    scrollRef.current?.scrollTo({
      y: Math.max(0, bodyY.current + columnY.current + Math.min(...offsets) - theme.spacing.xxl),
      animated: motionEnabled,
    });
  }

  const submit = useMutation({
    mutationFn: async () => {
      const parsed = parseMenuForm(form);
      if (!parsed.ok) {
        setErrors(parsed.errors);
        return false;
      }
      setErrors({});
      // Old photo objects are never deleted: listings may still reference them.
      const photoPath = photo
        ? (draftPath ?? (await uploadMenuPhoto(canteenId, photo)))
        : savedPath;
      const input: MenuItemInput = { ...parsed.value, photo_path: photoPath };
      if (item) await updateMenuItem(item.id, input);
      else await createMenuItem(canteenId, input);
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      releasePhoto(photo);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      // Guarded: on web the form can be opened by URL, with no screen to go back to.
      leave();
    },
  });

  const busy = submit.isPending || aiBusy;
  const saveError = submit.error
    ? isPhotoError(submit.error)
      ? t(submit.error.message as 'photo.errors.upload')
      : rpcErrorText(t, submit.error)
    : null;

  function save() {
    // A draft in flight may still change the fields (and is uploading the same photo).
    if (busy) return;
    const parsed = parseMenuForm(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      scrollToFirstError(parsed.errors);
      return;
    }
    setErrors({});
    submit.mutate();
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/canteen/menu');
  }

  function requestClose() {
    if (busy) return;
    if (isDirty) setDiscardOpen(true);
    else leave();
  }

  const footer = (
    <View style={styles.footer}>
      {isDirty ? (
        <View style={styles.footerState}>
          <View style={styles.dirtyDot} aria-hidden />
          <AppText variant="labelSm" color="textMuted">
            {t('menu.dirty')}
          </AppText>
        </View>
      ) : null}
      {saveError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="menu-save-error">
          {saveError}
        </AppText>
      ) : null}
      <Button
        label={t('menu.save')}
        icon="check"
        onPress={save}
        loading={submit.isPending}
        disabled={aiBusy}
        block
        testID="menu-save"
      />
    </View>
  );

  return (
    <>
      <Screen
        padded={false}
        safeTop={false}
        footer={footer}
        cap={theme.layout.formWideWidth}
        scrollRef={scrollRef}
        testID="menu-form"
      >
        <MenuFormTop title={title} dirty={isDirty} onClose={requestClose} />
        <View
          style={[styles.body, wide ? styles.bodyWide : null]}
          onLayout={(event) => {
            bodyY.current = event.nativeEvent.layout.y;
          }}
        >
          <View style={[styles.col, wide ? styles.colHalf : null]}>
            <View style={styles.previewBlock}>
              <View style={styles.group}>
                <AppText variant="labelMd">{t('menu.previewTitle')}</AppText>
                <AppText variant="labelSm" color="textMuted">
                  {t('menu.previewHint')}
                </AppText>
              </View>
              <MenuPreviewCard
                name={form.name}
                category={categoryName}
                price={form.price}
                description={form.description}
                shelfLifeHours={form.shelfLifeHours}
                isActive={form.isActive}
                savedPath={savedPath}
                localPhotoUri={photo?.uri ?? null}
              />
            </View>
            <MenuPhotoField
              savedPath={savedPath}
              photo={photo}
              onPhotoChange={changePhoto}
              replacing={replacing}
              onReplaceSaved={() => setReplacing(true)}
              onCancelReplace={() => setReplacing(false)}
              onRemoveSaved={() => {
                setReplacing(false);
                setSavedPath(null);
                setDraftPath(null);
              }}
              itemName={form.name}
              category={categoryName}
              disabled={busy}
            />
            <MenuAiPanel
              key={photo?.uri ?? savedPath ?? 'none'}
              hasPhoto={photo !== null || savedPath !== null}
              ensureUploaded={ensureDraftPhoto}
              onDraft={applyDraft}
              needsConfirm={
                form.name.trim() !== '' || form.description.trim() !== '' || form.category !== ''
              }
              onBusyChange={setAiBusy}
              disabled={busy}
            />
          </View>
          <View
            style={[styles.col, wide ? styles.colHalf : null]}
            onLayout={(event) => {
              columnY.current = event.nativeEvent.layout.y;
            }}
          >
            <View
              onLayout={(event) => {
                fieldY.current.name = event.nativeEvent.layout.y;
              }}
            >
              <TextField
                label={t('menu.name')}
                placeholder={t('menu.namePlaceholder')}
                labelAccessory={t('menu.required')}
                value={form.name}
                onChangeText={(name) => {
                  setForm((current) => ({ ...current, name }));
                  clearError('name');
                }}
                maxLength={120}
                error={errors.name ? t(errors.name, { max: 120 }) : undefined}
                testID="menu-name"
              />
            </View>
            <View
              onLayout={(event) => {
                fieldY.current.price = event.nativeEvent.layout.y;
              }}
            >
              <TextField
                label={t('menu.price')}
                placeholder={t('menu.pricePlaceholder')}
                labelAccessory={t('menu.required')}
                prefix="Rp"
                value={groupDigitsInput(form.price)}
                onChangeText={(price) => {
                  setForm((current) => ({
                    ...current,
                    price: price.replace(/\D/g, '').slice(0, 8),
                  }));
                  clearError('price');
                }}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={PRICE_INPUT_MAX_LENGTH}
                error={errors.price ? t(errors.price) : undefined}
                testID="menu-price"
              />
            </View>
            <View
              onLayout={(event) => {
                fieldY.current.category = event.nativeEvent.layout.y;
              }}
            >
              <CategoryPicker
                categories={categories.data ?? []}
                loading={categories.isPending}
                loadError={categories.isError ? rpcErrorText(t, categories.error) : null}
                onRetry={() => categories.refetch()}
                selectedId={form.category}
                onSelect={(category) => {
                  setForm((current) => ({ ...current, category }));
                  clearError('category');
                }}
                error={errors.category ? t(errors.category) : null}
                disabled={busy}
                required
              />
            </View>
            <View style={styles.group}>
              <AppText variant="labelMd">{t('menu.shelfLife')}</AppText>
              <Stepper
                label={t('menu.shelfLife')}
                value={form.shelfLifeHours}
                onChange={(shelfLifeHours) =>
                  setForm((current) => ({ ...current, shelfLifeHours }))
                }
                min={SHELF_LIFE_MIN}
                max={SHELF_LIFE_MAX}
                valueLabel={t('menu.shelfLifeValue', { count: form.shelfLifeHours })}
                disabled={busy}
                testID="menu-shelf-life"
              />
              <AppText variant="labelSm" color="textMuted">
                {t('menu.shelfLifeHelper')}
              </AppText>
              <AppText variant="labelSm" color="textMuted" testID="menu-shelf-life-example">
                {shelfLifeExample(t, form.shelfLifeHours, i18n.language)}
              </AppText>
            </View>
            <View
              onLayout={(event) => {
                fieldY.current.description = event.nativeEvent.layout.y;
              }}
            >
              <TextField
                label={t('menu.description')}
                placeholder={t('menu.descriptionPlaceholder')}
                labelAccessory={t('menu.descriptionCount', {
                  count: form.description.length,
                  max: MENU_DESCRIPTION_MAX,
                })}
                value={form.description}
                onChangeText={(description) => {
                  setForm((current) => ({ ...current, description }));
                  clearError('description');
                }}
                multiline
                maxLength={MENU_DESCRIPTION_MAX}
                error={
                  errors.description
                    ? t(errors.description, { max: MENU_DESCRIPTION_MAX })
                    : undefined
                }
                testID="menu-description"
              />
            </View>
            <Card testID="menu-status-card">
              <View style={styles.activeRow}>
                <PopOnChange trigger={form.isActive} from={theme.motion.badgeScaleFrom}>
                  <View
                    style={[
                      styles.activeIcon,
                      form.isActive ? styles.activeIconOn : styles.activeIconOff,
                    ]}
                  >
                    <Icon
                      name={form.isActive ? 'store' : 'eye-off'}
                      size="lg"
                      color={form.isActive ? 'success' : 'textMuted'}
                    />
                  </View>
                </PopOnChange>
                <View style={styles.activeText}>
                  <AppText variant="bodyStrong">
                    {form.isActive ? t('menu.active') : t('menu.inactive')}
                  </AppText>
                  <AppText variant="labelSm" color="textMuted">
                    {form.isActive ? t('menu.activeHelper') : t('menu.inactiveHelper')}
                  </AppText>
                </View>
                <Switch
                  label={t('menu.active')}
                  labelHidden
                  value={form.isActive}
                  onValueChange={(isActive) => setForm((current) => ({ ...current, isActive }))}
                  testID="menu-active"
                />
              </View>
            </Card>
          </View>
        </View>
      </Screen>

      <Dialog
        visible={discardOpen}
        title={t('menu.discardTitle')}
        icon="circle-alert"
        iconTone="danger"
        onClose={() => setDiscardOpen(false)}
        dismissable={!busy}
        footer={
          <>
            <Button
              label={t('menu.discardCancel')}
              variant="secondary"
              onPress={() => setDiscardOpen(false)}
              block
            />
            <Button
              label={t('menu.discardConfirm')}
              variant="danger"
              onPress={() => {
                setDiscardOpen(false);
                leave();
              }}
              block
              testID="menu-discard-confirm"
            />
          </>
        }
      >
        <AppText>{t('menu.discardMessage')}</AppText>
      </Dialog>
    </>
  );
}

/** Example start time for the shelf-life explanation (afternoon leftovers are typical). */
const EXAMPLE_COOKED_HOUR = 16;

/** "Contoh: dimasak pukul 16.00 dan tahan 4 jam, berarti habiskan sebelum 20.00." */
function shelfLifeExample(t: TFunction, hours: number, language: string): string {
  const sep = language === 'en' ? ':' : '.';
  const clock = (h: number) => `${String(h % 24).padStart(2, '0')}${sep}00`;
  const end = EXAMPLE_COOKED_HOUR + hours;
  return t(end >= 24 ? 'menu.shelfLifeExampleNextDay' : 'menu.shelfLifeExample', {
    cooked: clock(EXAMPLE_COOKED_HOUR),
    count: hours,
    until: clock(end),
  });
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.lg,
    gap: t.spacing.lg,
  },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  col: { gap: t.spacing.lg },
  colHalf: { flex: 1, minWidth: 0 },
  group: { gap: t.spacing.sm },
  previewBlock: { gap: t.spacing.md },
  footer: { gap: t.spacing.sm },
  footerState: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.layout.gutter,
  },
  topTitleWrap: { flex: 1, minWidth: 0, alignItems: 'center', gap: t.spacing.xs / 2 },
  topTitle: { textAlign: 'center' },
  dirtyRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  dirtyDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.urgency,
  },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  activeIcon: {
    width: t.layout.thumbSm,
    height: t.layout.thumbSm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIconOn: { backgroundColor: t.colors.successSoft },
  activeIconOff: { backgroundColor: t.colors.surfaceAlt },
  activeText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
