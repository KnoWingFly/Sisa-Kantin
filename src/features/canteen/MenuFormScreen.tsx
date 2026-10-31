import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  ErrorState,
  Icon,
  IconButton,
  Screen,
  Skeleton,
  Stepper,
  Switch,
  TextField,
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
import { CategoryPicker } from './CategoryPicker';
import { MenuPhotoField } from './MenuPhotoField';
import {
  MENU_DESCRIPTION_MAX,
  SHELF_LIFE_DEFAULT,
  SHELF_LIFE_MAX,
  SHELF_LIFE_MIN,
  parseMenuForm,
  type MenuFormErrorKey,
  type MenuFormField,
  type MenuFormInput,
} from './menuForm';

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
        <MenuFormTop title={title} />
        <View style={styles.body}>
          {item.isPending ? (
            <>
              <Skeleton height={160} radius="md" />
              <Skeleton height={50} radius="md" />
            </>
          ) : (
            <ErrorState message={rpcErrorText(t, item.error)} onRetry={() => void item.refetch()} />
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

function MenuFormTop({ title }: { title: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  useDocumentTitle(title);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/canteen/menu'));
  return (
    <View style={[styles.top, { paddingTop: insets.top + theme.spacing.md }]}>
      <IconButton icon="x" tone="neutral" accessibilityLabel={t('common.close')} onPress={close} />
      <AppText variant="titleLg" role="heading" aria-level={1} style={styles.topTitle}>
        {title}
      </AppText>
      <Button label={t('common.cancel')} variant="ghost" size="compact" onPress={close} />
    </View>
  );
}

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
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<MenuFormInput>({
    name: item?.name ?? '',
    price: item ? String(item.normal_price) : '',
    category: item?.category_id ?? '',
    shelfLifeHours: item?.shelf_life_hours ?? SHELF_LIFE_DEFAULT,
    description: item?.description ?? '',
    isActive: item?.is_active ?? true,
  });
  const [errors, setErrors] = useState<Partial<Record<MenuFormField, MenuFormErrorKey>>>({});
  const [savedPath, setSavedPath] = useState<string | null>(item?.photo_path ?? null);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  // Replace shows the drop zone but keeps the saved photo until a new one is chosen.
  const [replacing, setReplacing] = useState(false);
  const categories = useQuery({ queryKey: canteenKeys.categories, queryFn: fetchCategories });

  function changePhoto(next: PreparedPhoto | null) {
    if (photo && photo !== next) releasePhoto(photo);
    setPhoto(next);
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
      const photoPath = photo ? await uploadMenuPhoto(canteenId, photo) : savedPath;
      const input: MenuItemInput = { ...parsed.value, photo_path: photoPath };
      if (item) await updateMenuItem(item.id, input);
      else await createMenuItem(canteenId, input);
      return true;
    },
    onSuccess: (done) => {
      if (!done) return;
      releasePhoto(photo);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      router.back();
    },
  });

  const busy = submit.isPending;
  const saveError = submit.error
    ? isPhotoError(submit.error)
      ? t(submit.error.message as 'photo.errors.upload')
      : rpcErrorText(t, submit.error)
    : null;

  const footer = (
    <View style={styles.footer}>
      {saveError ? (
        <AppText variant="labelMd" color="danger" role="alert" testID="menu-save-error">
          {saveError}
        </AppText>
      ) : null}
      <Button
        label={t('menu.save')}
        icon="check"
        onPress={() => submit.mutate()}
        loading={submit.isPending}
        block
        testID="menu-save"
      />
    </View>
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={footer}
      cap={theme.layout.formWideWidth}
      testID="menu-form"
    >
      <MenuFormTop title={title} />
      <View style={[styles.body, wide ? styles.bodyWide : null]}>
        <View style={[styles.col, wide ? styles.colHalf : null]}>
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
            }}
            itemName={form.name}
            category={form.category}
            disabled={busy}
          />
        </View>
        <View style={[styles.col, wide ? styles.colHalf : null]}>
          <TextField
            label={t('menu.name')}
            placeholder={t('menu.namePlaceholder')}
            labelAccessory={t('menu.required')}
            value={form.name}
            onChangeText={(name) => setForm((f) => ({ ...f, name }))}
            maxLength={120}
            error={errors.name ? t(errors.name, { max: 120 }) : undefined}
            testID="menu-name"
          />
          <TextField
            label={t('menu.price')}
            placeholder={t('menu.pricePlaceholder')}
            labelAccessory={t('menu.required')}
            prefix="Rp"
            value={groupDigitsInput(form.price)}
            onChangeText={(price) =>
              setForm((f) => ({ ...f, price: price.replace(/\D/g, '').slice(0, 8) }))
            }
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={PRICE_INPUT_MAX_LENGTH}
            error={errors.price ? t(errors.price) : undefined}
            testID="menu-price"
          />
          <CategoryPicker
            categories={categories.data ?? []}
            loading={categories.isPending}
            loadError={categories.isError ? rpcErrorText(t, categories.error) : null}
            onRetry={() => void categories.refetch()}
            selectedId={form.category}
            onSelect={(category) => setForm((f) => ({ ...f, category }))}
            error={errors.category ? t(errors.category) : null}
            disabled={busy}
          />
          <View style={styles.group}>
            <AppText variant="labelMd">{t('menu.shelfLife')}</AppText>
            <Stepper
              label={t('menu.shelfLife')}
              value={form.shelfLifeHours}
              onChange={(shelfLifeHours) => setForm((f) => ({ ...f, shelfLifeHours }))}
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
          <TextField
            label={t('menu.description')}
            placeholder={t('menu.descriptionPlaceholder')}
            labelAccessory={t('menu.descriptionCount', {
              count: form.description.length,
              max: MENU_DESCRIPTION_MAX,
            })}
            value={form.description}
            onChangeText={(description) => setForm((f) => ({ ...f, description }))}
            multiline
            maxLength={MENU_DESCRIPTION_MAX}
            error={
              errors.description ? t(errors.description, { max: MENU_DESCRIPTION_MAX }) : undefined
            }
            testID="menu-description"
          />
          <Card>
            <View style={styles.activeRow}>
              <View style={styles.activeIcon}>
                <Icon name="store" size="lg" color="success" />
              </View>
              <View style={styles.activeText}>
                <AppText variant="bodyStrong">{t('menu.active')}</AppText>
                <AppText variant="labelSm" color="textMuted">
                  {t('menu.activeHelper')}
                </AppText>
              </View>
              <Switch
                label={t('menu.active')}
                labelHidden
                value={form.isActive}
                onValueChange={(isActive) => setForm((f) => ({ ...f, isActive }))}
                testID="menu-active"
              />
            </View>
          </Card>
        </View>
      </View>
    </Screen>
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
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  col: { gap: t.spacing.lg },
  colHalf: { flex: 1, minWidth: 0 },
  group: { gap: t.spacing.sm },
  footer: { gap: t.spacing.sm },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.layout.gutter,
  },
  topTitle: { flex: 1, minWidth: 0, textAlign: 'center' },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  activeIcon: {
    width: t.layout.thumbSm,
    height: t.layout.thumbSm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  activeText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
