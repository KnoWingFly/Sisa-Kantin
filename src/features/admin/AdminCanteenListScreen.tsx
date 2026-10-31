import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import {
  AppText,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  PressableScale,
  type DataColumn,
} from '@/components';
import { formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { adminKeys, fetchCanteens, type CanteenRow, type CreatedCanteen } from './api';
import { AdminPage } from './AdminPage';
import { CanteenFormPanel } from './CanteenFormPanel';
import { CredentialsDialog } from './CredentialsDialog';
import { relativeTime } from './relativeTime';
import { StatusPill } from './StatusPill';

type Filter = 'all' | 'active' | 'inactive';
type Credentials = { loginId: string; password: string; kind: 'created' | 'reset' };

/** Daftar kantin: search, status chips, table (stacked rows on phones) and the add panel. */
export function AdminCanteenListScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const canteens = useQuery({ queryKey: adminKeys.canteens, queryFn: fetchCanteens });
  const rows = canteens.data ?? [];

  const counts = {
    all: rows.length,
    active: rows.filter((r) => r.is_active).length,
    inactive: rows.filter((r) => !r.is_active).length,
  };
  const needle = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      (filter === 'all' || (filter === 'active') === r.is_active) &&
      (needle === '' ||
        r.name.toLowerCase().includes(needle) ||
        r.login_id.toLowerCase().includes(needle) ||
        r.location.toLowerCase().includes(needle)),
  );
  const open = (row: CanteenRow) =>
    router.push({ pathname: '/admin/canteens/[id]', params: { id: row.id } });

  const status = (row: CanteenRow) => (
    <StatusPill
      label={row.is_active ? t('admin.list.statusActive') : t('admin.list.statusInactive')}
      tone={row.is_active ? 'success' : 'neutral'}
    />
  );
  const name = (row: CanteenRow) => (
    <View style={styles.name}>
      <View style={[styles.tile, row.is_active ? null : styles.tileOff]}>
        <Icon name="store" color={row.is_active ? 'primaryText' : 'textMuted'} />
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {row.name}
        </AppText>
        <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
          {row.location}
        </AppText>
      </View>
    </View>
  );
  const offers = (row: CanteenRow) =>
    !row.is_active ? (
      <AppText color="textMuted">-</AppText>
    ) : row.active_listings === 0 ? (
      <StatusPill label={t('admin.list.empty')} tone="neutral" plain />
    ) : (
      <View style={styles.offers}>
        <AppText variant="bodyStrong">
          {t('admin.list.listingsCount', { count: row.active_listings })}
        </AppText>
        <StatusPill
          label={t('admin.list.surplus', { count: row.active_portions })}
          tone="success"
          plain
        />
      </View>
    );
  const lastSignIn = (row: CanteenRow) => {
    if (!row.last_sign_in_at) {
      return <AppText color="textMuted">{t('admin.list.neverSignedIn')}</AppText>;
    }
    const day = relativeTime(row.last_sign_in_at, i18n.language);
    return (
      <View>
        <AppText variant="bodyMedium">{day.charAt(0).toUpperCase() + day.slice(1)}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('admin.list.at', { time: formatTime(row.last_sign_in_at, i18n.language) })}
        </AppText>
      </View>
    );
  };
  // Looks like a button; the whole row is the pressable (a nested button is invalid HTML).
  const viewButton = () => (
    <View style={styles.view}>
      <AppText variant="labelMd" color="primaryText">
        {t('admin.list.view')}
      </AppText>
    </View>
  );
  const columns: DataColumn<CanteenRow>[] = [
    { key: 'name', header: t('admin.list.colCanteen'), flex: 3, render: name },
    { key: 'status', header: t('admin.list.colStatus'), flex: 1.4, render: status },
    { key: 'listings', header: t('admin.list.colListings'), flex: 1.8, render: offers },
    { key: 'signIn', header: t('admin.list.colLastSignIn'), flex: 1.4, render: lastSignIn },
    {
      key: 'action',
      header: t('admin.list.colAction'),
      flex: 0.8,
      align: 'end',
      render: () => viewButton(),
    },
  ];

  function onCreated({ created, password }: { created: CreatedCanteen; password: string }) {
    setCredentials({ loginId: created.loginId, password, kind: 'created' });
  }

  return (
    <AdminPage
      title={t('admin.list.title')}
      subtitle={t('admin.list.subtitle')}
      refreshing={canteens.isRefetching}
      onRefresh={() => void canteens.refetch()}
      action={
        <Button
          label={t('admin.list.add')}
          icon="circle-plus"
          onPress={() => setAdding(true)}
          size="compact"
        />
      }
    >
      <View style={styles.toolbar}>
        <View style={styles.search}>
          <Icon name="search" color="textMuted" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('admin.list.searchPlaceholder')}
            placeholderTextColor={theme.colors.placeholder}
            accessibilityLabel={t('admin.list.searchPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: theme.colors.text }]}
          />
        </View>
        <View style={styles.filters} role="radiogroup" aria-label={t('admin.list.filters')}>
          {(['all', 'active', 'inactive'] as const).map((f) => (
            <PressableScale
              key={f}
              accessibilityRole="radio"
              accessibilityState={{ checked: filter === f }}
              onPress={() => setFilter(f)}
              style={[styles.filter, filter === f ? styles.filterOn : null]}
            >
              <AppText variant="labelMd" color={filter === f ? 'primaryText' : 'textMuted'}>
                {t(
                  f === 'all'
                    ? 'admin.list.filterAll'
                    : f === 'active'
                      ? 'admin.list.filterActive'
                      : 'admin.list.filterInactive',
                  { count: counts[f] },
                )}
              </AppText>
            </PressableScale>
          ))}
        </View>
      </View>

      {canteens.isPending ? (
        <Loading />
      ) : canteens.isError ? (
        <ErrorState
          message={rpcErrorText(t, canteens.error)}
          onRetry={() => void canteens.refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={(r) => r.id}
          onRowPress={open}
          rowLabel={(r) => t('admin.list.viewA11y', { name: r.name })}
          isDimmed={(r) => !r.is_active}
          renderStacked={(r) => (
            <View style={styles.stacked}>
              {name(r)}
              <View style={styles.stackedMeta}>
                {status(r)}
                {offers(r)}
              </View>
              <View style={styles.stackedMeta}>
                <AppText variant="captionXs" color="textMuted">
                  {t('admin.list.colLastSignIn')}
                </AppText>
                {lastSignIn(r)}
              </View>
            </View>
          )}
          empty={
            rows.length === 0 ? (
              <EmptyState
                title={t('admin.list.emptyTitle')}
                message={t('admin.list.emptyMessage')}
                icon="store"
                action={{ label: t('admin.list.add'), onPress: () => setAdding(true) }}
              />
            ) : (
              <EmptyState
                title={t('admin.list.noMatchTitle')}
                message={t('admin.list.noMatchMessage')}
                icon="search"
              />
            )
          }
        />
      )}

      <CanteenFormPanel visible={adding} onClose={() => setAdding(false)} onCreated={onCreated} />
      <CredentialsDialog credentials={credentials} onDone={() => setCredentials(null)} />
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
    ...t.elevation,
  },
  search: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.statTileMin * 2,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.inputHeight - t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    ...t.type.body,
    paddingVertical: t.spacing.sm,
    outlineWidth: 0,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    gap: t.spacing.xs,
    padding: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  filter: {
    minHeight: t.layout.chipHeight,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterOn: { backgroundColor: t.colors.primarySoft },
  name: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  tile: {
    width: t.layout.iconTile + t.spacing.xs,
    height: t.layout.iconTile + t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOff: { backgroundColor: t.colors.surfaceAlt },
  offers: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexWrap: 'wrap' },
  view: {
    minHeight: t.layout.chipHeight,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stacked: { gap: t.spacing.sm },
  stackedMeta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, flexWrap: 'wrap' },
}));
