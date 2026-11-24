import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';

import {
  AppText,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  Icon,
  IconButton,
  JellyRadio,
  ResponsiveGrid,
  Screen,
  ScreenHeader,
  SegmentedControl,
  SkeletonCard,
  categoryIcon,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  deleteMenuItem,
  fetchCanteen,
  fetchCanteenListings,
  fetchMenu,
  setMenuItemActive,
  type MenuItem,
} from './api';
import { categoryLabel } from './CategoryPicker';
import { MenuActionsSheet } from './menu/MenuActionsSheet';
import { MenuCard } from './menu/MenuCard';
import { MenuHelpSheet } from './menu/MenuHelpSheet';
import { MenuSummary } from './menu/MenuSummary';
import {
  filterMenuItems,
  groupMenuShelves,
  menuCategoryCounts,
  menuStatusCounts,
  type MenuStatus,
} from './menu/menuList';

type Notice = { id: number; tone: 'success' | 'danger'; text: string };

/** Radio value for the uncategorised shelf: a chip cannot hold '' (the "every category" value). */
const UNCATEGORISED = '__uncategorised__';

/**
 * Menu (DESIGN.md section 11, screen 09; direction A "Rak Menu"). The header says how much of the
 * menu students can see, the toolbar narrows it down, and the board is one shelf per category with
 * photo-first cards. The only write on a card is the explicit Aktif switch; Ubah and Hapus live in
 * the overflow sheet. Stock never appears here: a menu item has no stock.
 */
export function MenuScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { breakpoint } = useBreakpoint();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<MenuStatus>('all');
  const [category, setCategory] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [actions, setActions] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);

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
  // The same query Penawaran uses, so the "Sedang ditawarkan" chip never disagrees with that tab.
  const activeListings = useQuery({
    queryKey: canteenKeys.listings('active'),
    queryFn: () => fetchCanteenListings('active'),
    enabled: canteenId !== null,
  });

  function showNotice(next: Omit<Notice, 'id'>) {
    setNotice({ ...next, id: Date.now() });
  }

  // The notice confirms one action; it clears itself instead of becoming a page fixture.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const toggle = useMutation({
    mutationFn: (vars: { id: string; name: string; active: boolean }) =>
      setMenuItemActive(vars.id, vars.active),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: canteenKeys.menu });
      const previous = queryClient.getQueryData<MenuItem[]>(canteenKeys.menu);
      queryClient.setQueryData<MenuItem[]>(canteenKeys.menu, (old) =>
        old?.map((item) => (item.id === vars.id ? { ...item, is_active: vars.active } : item)),
      );
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(canteenKeys.menu, context.previous);
      showNotice({ tone: 'danger', text: rpcErrorText(t, error) });
    },
    onSuccess: (_data, vars) => {
      showNotice({
        tone: 'success',
        text: t(vars.active ? 'menu.toggledOn' : 'menu.toggledOff', { name: vars.name }),
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: canteenKeys.menu });
      void queryClient.invalidateQueries({ queryKey: canteenKeys.listings('active') });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteMenuItem(id),
    onSuccess: () => {
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: canteenKeys.menu });
      void queryClient.invalidateQueries({ queryKey: canteenKeys.listings('active') });
    },
  });
  const removeError = remove.isError
    ? rpcErrorCode(remove.error) === 'MENU_HAS_ACTIVE_LISTING'
      ? t('menu.deleteBlocked')
      : rpcErrorText(t, remove.error)
    : null;

  const items = menu.data ?? [];
  const counts = menuStatusCounts(items);
  const categories = menuCategoryCounts(items);
  const visible = filterMenuItems(items, { status, category, search });
  const shelves = groupMenuShelves(visible);
  const needle = search.trim();
  const hasFilters = status !== 'all' || category !== null;

  const offered = new Set((activeListings.data ?? []).map((listing) => listing.menu_item_id));

  function clearAll() {
    setSearch('');
    setStatus('all');
    setCategory(null);
  }

  const noResultsAction = hasFilters
    ? { label: t('menu.clearFilters'), onPress: clearAll }
    : needle !== ''
      ? { label: t('menu.clearSearch'), onPress: () => setSearch('') }
      : undefined;

  return (
    <>
      <Screen
        padded={false}
        safeTop={false}
        refreshing={menu.isRefetching}
        onRefresh={() => void menu.refetch()}
        testID="canteen-menu"
      >
        <ScreenHeader
          variant="card"
          eyebrow={t('menu.eyebrow')}
          title={t('menu.title')}
          action={
            <IconButton
              icon="circle-help"
              tone="hero"
              accessibilityLabel={t('menu.helpA11y')}
              onPress={() => setHelpOpen(true)}
              testID="menu-help"
            />
          }
        >
          <MenuSummary
            canteen={canteen.data?.name ?? ''}
            active={counts.active}
            inactive={counts.inactive}
          />
        </ScreenHeader>

        <View style={styles.body}>
          <View style={styles.toolbar}>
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
                maxLength={60}
                testID="menu-search"
              />
              {search !== '' ? (
                <IconButton
                  icon="x"
                  accessibilityLabel={t('menu.clearSearchA11y')}
                  onPress={() => setSearch('')}
                  testID="menu-search-clear"
                />
              ) : null}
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

          {items.length > 0 ? (
            <SegmentedControl<MenuStatus>
              label={t('menu.statusLabel')}
              value={status}
              onChange={setStatus}
              options={[
                {
                  value: 'all',
                  label: t('menu.statusAll', { count: counts.all }),
                  testID: 'menu-status-all',
                },
                {
                  value: 'active',
                  label: t('menu.statusActive', { count: counts.active }),
                  testID: 'menu-status-active',
                },
                {
                  value: 'inactive',
                  label: t('menu.statusInactive', { count: counts.inactive }),
                  testID: 'menu-status-inactive',
                },
              ]}
            />
          ) : null}

          {items.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('menu.filterLabel')}
              style={styles.chipScroll}
              contentContainerStyle={styles.chips}
            >
              <JellyRadio
                label={t('menu.filterLabel')}
                options={[
                  {
                    value: 'all',
                    label: t('menu.filterAll', { count: items.length }),
                    testID: 'menu-category-all',
                  },
                  ...categories.map((entry) => ({
                    // The empty category needs a value a radio can hold; '' is reserved for none.
                    value: entry.category || UNCATEGORISED,
                    label: t('menu.categoryCount', {
                      category: entry.category
                        ? categoryLabel(t, entry.category)
                        : t('menu.noCategory'),
                      count: entry.count,
                    }),
                    testID: `menu-category-${entry.category || 'none'}`,
                  })),
                ]}
                value={category === null ? 'all' : category || UNCATEGORISED}
                onChange={(next) =>
                  setCategory(next === 'all' ? null : next === UNCATEGORISED ? '' : next)
                }
                onDeselect={() => setCategory(null)}
              />
            </ScrollView>
          ) : null}

          {notice ? (
            <FadeRise key={notice.id} style={styles.noticeWrap}>
              <View
                style={[styles.notice, notice.tone === 'danger' ? styles.noticeDanger : null]}
                role="status"
                testID="menu-notice"
              >
                <Icon
                  name={notice.tone === 'danger' ? 'circle-alert' : 'circle-check'}
                  size="sm"
                  color={notice.tone === 'danger' ? 'danger' : 'success'}
                />
                <AppText
                  variant="labelMd"
                  color={notice.tone === 'danger' ? 'danger' : 'success'}
                  style={styles.flex}
                >
                  {notice.text}
                </AppText>
              </View>
            </FadeRise>
          ) : null}

          <FadeSwap
            swapKey={`${status}-${category ?? 'all'}-${needle === '' ? 'all' : 'find'}`}
            style={styles.listWrap}
          >
            {menu.isPending ? (
              <ResponsiveGrid
                minItemWidth={theme.layout.menuCardMin}
                maxColumns={3}
                gap="md"
                testID="menu-skeleton"
              >
                {[0, 1, 2].map((cell) => (
                  <View key={cell} aria-hidden>
                    <SkeletonCard />
                  </View>
                ))}
              </ResponsiveGrid>
            ) : menu.isError ? (
              <ErrorState message={rpcErrorText(t, menu.error)} onRetry={() => menu.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState
                icon="utensils"
                title={t('menu.emptyTitle')}
                message={t('menu.emptyMessage')}
                action={{ label: t('menu.add'), onPress: () => router.push('/canteen/menu/new') }}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                icon="search"
                title={t('menu.noResults')}
                message={needle !== '' ? t('menu.noResultsMessage') : t('menu.noResultsFiltered')}
                action={noResultsAction}
              />
            ) : (
              <View style={styles.shelves}>
                {shelves.map((shelf) => (
                  <View key={shelf.category || 'none'} style={styles.shelf}>
                    <View style={styles.shelfHeader}>
                      <View style={styles.shelfIcon} aria-hidden>
                        <Icon name={categoryIcon(shelf.category)} size="md" color="primaryText" />
                      </View>
                      <AppText variant="titleMd" style={styles.flex}>
                        {shelf.category ? categoryLabel(t, shelf.category) : t('menu.noCategory')}
                      </AppText>
                      <AppText variant="labelSm" color="textMuted">
                        {t('menu.shelfCount', { count: shelf.items.length })}
                      </AppText>
                    </View>
                    <ResponsiveGrid minItemWidth={theme.layout.menuCardMin} maxColumns={3} gap="md">
                      {shelf.items.map((item, index) => (
                        <FadeRise key={item.id} index={index}>
                          <MenuCard
                            item={item}
                            variant={breakpoint === 'phone' ? 'row' : 'tile'}
                            offered={offered.has(item.id)}
                            onEdit={() =>
                              router.push({
                                pathname: '/canteen/menu/[id]',
                                params: { id: item.id },
                              })
                            }
                            onToggle={(active) =>
                              toggle.mutate({ id: item.id, name: item.name, active })
                            }
                            onActions={() => setActions(item)}
                          />
                        </FadeRise>
                      ))}
                    </ResponsiveGrid>
                  </View>
                ))}
              </View>
            )}
          </FadeSwap>
        </View>
      </Screen>

      <MenuHelpSheet visible={helpOpen} onClose={() => setHelpOpen(false)} />

      {actions ? (
        <MenuActionsSheet
          item={actions}
          offered={offered.has(actions.id)}
          onClose={() => setActions(null)}
          onEdit={() => {
            const id = actions.id;
            setActions(null);
            router.push({ pathname: '/canteen/menu/[id]', params: { id } });
          }}
          onDelete={() => {
            remove.reset();
            setDeleting(actions);
            setActions(null);
          }}
        />
      ) : null}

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
    </>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingVertical: t.spacing.lg,
    gap: t.spacing.md,
  },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  searchBox: {
    flex: 1,
    minWidth: 0,
    height: t.layout.buttonHeightCompact,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingLeft: t.spacing.lg,
    paddingRight: t.spacing.xs,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  search: {
    flex: 1,
    minWidth: 0,
    color: t.colors.text,
    ...t.type.body,
  },
  // Full-bleed scroller with the gutter as content padding, so a swollen chip is never clipped.
  chipScroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  chips: { paddingHorizontal: t.layout.gutter, gap: t.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  listWrap: { gap: t.spacing.md },
  noticeWrap: { width: '100%' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.successSoft,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.successBorder,
  },
  noticeDanger: {
    backgroundColor: t.colors.dangerSoft,
    borderColor: t.colors.danger,
  },
  shelves: { gap: t.spacing.xl },
  shelf: { gap: t.spacing.md },
  shelfHeader: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  shelfIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
}));
