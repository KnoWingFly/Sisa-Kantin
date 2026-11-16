import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Dialog,
  Icon,
  IconButton,
  JellyRadio,
  categoryIcon,
  EmptyState,
  ErrorState,
  FadeRise,
  PhotoThumb,
  PressableScale,
  ResponsiveGrid,
  Screen,
  ScreenHeader,
  Skeleton,
  StatusChip,
  Switch,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatRupiah } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  deleteMenuItem,
  fetchCanteen,
  fetchMenu,
  setMenuItemActive,
  type MenuItem,
} from './api';
import { categoryLabel } from './CategoryPicker';

/** Menu (DESIGN.md section 11, screen 09): search, category chips and one row per item. */
export function MenuScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const canteen = useQuery({
    queryKey: canteenKeys.info,
    queryFn: () => fetchCanteen(canteenId as string),
    enabled: canteenId !== null,
  });
  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setMenuItemActive(id, active),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['canteen'] }),
  });
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => deleteMenuItem(id),
    onSuccess: () => {
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
    },
  });
  const removeError = remove.isError
    ? rpcErrorCode(remove.error) === 'MENU_HAS_ACTIVE_LISTING'
      ? t('menu.deleteBlocked')
      : rpcErrorText(t, remove.error)
    : null;

  const items = menu.data ?? [];
  const activeCount = items.filter((i) => i.is_active).length;
  const categories = [...new Set(items.map((i) => i.category).filter((c) => c !== ''))].sort();
  const needle = search.trim().toLowerCase();
  const shown = items.filter(
    (i) =>
      (category === null || i.category === category) &&
      (needle === '' || i.name.toLowerCase().includes(needle)),
  );

  return (
    <Screen padded={false} safeTop={false} testID="canteen-menu">
      <ScreenHeader
        variant="card"
        eyebrow={t('menu.eyebrow')}
        title={t('menu.title')}
        action={
          <View style={styles.headerIcon}>
            <Icon name="utensils" size="xl" color="onHero" />
          </View>
        }
      >
        <View style={styles.subtitle}>
          <View style={styles.subtitleDot} />
          <AppText variant="body" color="onHeroMuted">
            {t('menu.headerSubtitle', { canteen: canteen.data?.name ?? '', count: activeCount })}
          </AppText>
        </View>
      </ScreenHeader>
      <View style={styles.body}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Icon name="search" size="md" color="textMuted" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('menu.searchPlaceholder')}
              placeholderTextColor={theme.colors.placeholder}
              accessibilityLabel={t('menu.search')}
              style={styles.search}
              returnKeyType="search"
              testID="menu-search"
            />
          </View>
          <Button
            label={t('menu.add')}
            icon="plus"
            size="compact"
            accessibilityLabel={t('menu.addA11y')}
            onPress={() => router.push('/canteen/menu/new')}
            testID="menu-add"
          />
        </View>
        {categories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chips}
          >
            <JellyRadio
              label={t('menu.filterLabel')}
              options={[
                { value: 'all', label: t('menu.filterAll', { count: items.length }) },
                ...categories.map((c) => ({ value: c, label: categoryLabel(t, c) })),
              ]}
              value={category ?? 'all'}
              onChange={(next) => setCategory(next === 'all' ? null : next)}
            />
          </ScrollView>
        ) : null}
        {items.length > 0 ? (
          <View style={styles.strip}>
            <View style={styles.stripItem}>
              <Icon name="circle-check" size="md" color="success" />
              <AppText variant="labelMd" color="textMuted">
                {t('menu.countActive', { count: activeCount })}
              </AppText>
            </View>
            <AppText variant="labelSm" color="textMuted">
              {t('menu.countInactive', { count: items.length - activeCount })}
            </AppText>
          </View>
        ) : null}
        {toggle.isError ? (
          <AppText color="danger" role="alert">
            {rpcErrorText(t, toggle.error)}
          </AppText>
        ) : null}
        {menu.isPending ? (
          <View style={styles.list} aria-hidden>
            <Skeleton height={88} radius="md" />
            <Skeleton height={88} radius="md" />
            <Skeleton height={88} radius="md" />
          </View>
        ) : menu.isError ? (
          <ErrorState message={rpcErrorText(t, menu.error)} onRetry={() => menu.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="utensils"
            title={t('menu.emptyTitle')}
            message={t('menu.emptyMessage')}
            action={{ label: t('menu.add'), onPress: () => router.push('/canteen/menu/new') }}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon="search" title={t('menu.noResults')} />
        ) : (
          <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={3} gap="sm">
            {shown.map((item, index) => (
              <FadeRise key={item.id} index={index}>
                <MenuRow
                  item={item}
                  onToggle={(active) => toggle.mutate({ id: item.id, active })}
                  onDelete={() => {
                    remove.reset();
                    setDeleting(item);
                  }}
                />
              </FadeRise>
            ))}
          </ResponsiveGrid>
        )}
      </View>
      <Dialog
        visible={deleting !== null}
        title={t('menu.deleteTitle')}
        icon="trash-2"
        iconTone="danger"
        onClose={() => setDeleting(null)}
        dismissable={!remove.isPending}
        footer={
          <>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={() => setDeleting(null)}
              disabled={remove.isPending}
              block
            />
            <Button
              label={t('menu.deleteConfirm')}
              variant="danger"
              onPress={() => deleting && remove.mutate(deleting.id)}
              loading={remove.isPending}
              block
              testID="menu-delete-confirm"
            />
          </>
        }
      >
        <AppText>{t('menu.deleteMessage', { name: deleting?.name ?? '' })}</AppText>
        {removeError ? (
          <AppText color="danger" role="alert" testID="menu-delete-error">
            {removeError}
          </AppText>
        ) : null}
      </Dialog>
    </Screen>
  );
}

function MenuRow({
  item,
  onToggle,
  onDelete,
}: {
  item: MenuItem;
  onToggle: (active: boolean) => void;
  onDelete: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const price = formatRupiah(item.normal_price);
  return (
    <Card testID={`menu-row-${item.id}`}>
      <View style={[styles.row, item.is_active ? null : styles.dimmed]}>
        <PressableScale
          containerStyle={styles.main}
          style={styles.mainInner}
          accessibilityRole="button"
          accessibilityLabel={t('menu.editA11y', { name: item.name })}
          onPress={() => router.push({ pathname: '/canteen/menu/[id]', params: { id: item.id } })}
        >
          <View>
            <PhotoThumb
              variant="thumb"
              path={item.photo_path}
              label={item.name}
              category={item.category}
            />
            <View style={styles.badge} aria-hidden>
              <Icon name={categoryIcon(item.category)} size="xs" color="primaryText" />
            </View>
          </View>
          <View style={styles.text}>
            <AppText variant="titleMd" numberOfLines={2}>
              {item.name}
            </AppText>
            <AppText variant="body" color="textMuted">
              {item.category
                ? t('menu.rowMeta', { price, category: categoryLabel(t, item.category) })
                : t('menu.rowMetaNoCategory', { price })}
            </AppText>
            {item.is_active ? null : <StatusChip label={t('menu.inactive')} tone="neutral" />}
          </View>
        </PressableScale>
        <Switch
          label={t('menu.activeA11y', { name: item.name })}
          labelHidden
          value={item.is_active}
          onValueChange={onToggle}
          testID={`menu-active-${item.id}`}
        />
        <IconButton
          icon="trash-2"
          tone="danger"
          accessibilityLabel={t('menu.deleteA11y', { name: item.name })}
          onPress={onDelete}
          testID={`menu-delete-${item.id}`}
        />
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  headerIcon: {
    width: t.layout.thumbSize,
    height: t.layout.thumbSize,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.heroTile,
  },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  subtitleDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroDot,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  searchBox: {
    flex: 1,
    minWidth: 0,
    height: t.layout.buttonHeightCompact,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  search: { flex: 1, minWidth: 0, color: t.colors.text, ...t.type.body },
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  // Full-bleed scroller with the gutter as content padding, so a swollen first chip grows into the
  // padding instead of being clipped at the scroll edge.
  chipScroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  chips: { paddingHorizontal: t.layout.gutter },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  stripItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  list: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  dimmed: { opacity: t.opacity.pressed },
  main: { flex: 1, minWidth: 0 },
  mainInner: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2, alignItems: 'flex-start' },
  badge: {
    position: 'absolute',
    right: -t.spacing.xs,
    bottom: -t.spacing.xs,
    width: t.layout.icon.xl - t.spacing.xs,
    height: t.layout.icon.xl - t.spacing.xs,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
}));
