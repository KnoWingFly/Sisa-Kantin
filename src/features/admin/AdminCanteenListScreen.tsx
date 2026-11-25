import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  FadeRise,
  Icon,
  JellyRadio,
  PressableScale,
  Skeleton,
  easeOut,
  useMotionEnabled,
} from '@/components';
import { formatCount, formatShortDate, formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { adminKeys, fetchCanteens, type CanteenRow, type CreatedCanteen } from './api';
import { AdminPage } from './AdminPage';
import { CanteenFormPanel } from './CanteenFormPanel';
import { CredentialsDialog } from './CredentialsDialog';
import { MetricBand } from './canteens/MetricBand';
import { relativeTime } from './relativeTime';
import { StatusPill } from './StatusPill';

type Filter = 'all' | 'active' | 'inactive';
type Credentials = { loginId: string; password: string; kind: 'created' | 'reset' };

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function RowChevron({ hovered }: { hovered: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const x = useSharedValue(0);

  useEffect(() => {
    const to = hovered ? theme.spacing.xs / 2 : 0;
    x.set(motionEnabled ? withTiming(to, { duration: theme.motion.fast, easing: easeOut }) : to);
  }, [hovered, motionEnabled, theme.motion.fast, theme.spacing.xs, x]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View style={[styles.chevron, slide]}>
      <Icon name="chevron-right" size="sm" color={hovered ? 'primaryText' : 'textMuted'} />
    </Animated.View>
  );
}

function LastSignIn({ row }: { row: CanteenRow }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  if (!row.last_sign_in_at) {
    return (
      <View style={styles.fact}>
        <AppText variant="bodyMedium" color="textMuted">
          {t('admin.list.neverSignedIn')}
        </AppText>
        <AppText variant="captionXs" color="textMuted">
          {t('admin.list.neverSignedInNote')}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.fact}>
      <AppText variant="bodyMedium">
        {capitalise(relativeTime(row.last_sign_in_at, i18n.language))}
      </AppText>
      <AppText variant="captionXs" color="textMuted">
        {t('admin.list.at', { time: formatTime(row.last_sign_in_at, i18n.language) })}
      </AppText>
    </View>
  );
}

function Offers({ row }: { row: CanteenRow }) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!row.is_active) {
    return (
      <View style={styles.fact}>
        <AppText variant="bodyMedium" color="textMuted">
          {t('admin.list.offersClosed')}
        </AppText>
        <AppText variant="captionXs" color="textMuted">
          {t('admin.list.offersClosedNote')}
        </AppText>
      </View>
    );
  }
  if (row.active_listings === 0) {
    return (
      <View style={styles.fact}>
        <AppText variant="bodyMedium" color="textMuted">
          {t('admin.list.noOffers')}
        </AppText>
        <AppText variant="captionXs" color="textMuted">
          {t('admin.list.noOffersNote')}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.fact}>
      <AppText variant="bodyStrong">
        {t('admin.list.listingsCount', { count: row.active_listings })}
      </AppText>
      <AppText variant="captionXs" color="textMuted">
        {t('admin.list.surplus', { count: row.active_portions })}
      </AppText>
    </View>
  );
}

function Status({ row }: { row: CanteenRow }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.fact}>
      <StatusPill
        label={row.is_active ? t('admin.list.statusActive') : t('admin.list.statusInactive')}
        tone={row.is_active ? 'success' : 'neutral'}
      />
      <AppText variant="captionXs" color="textMuted">
        {row.is_active ? t('admin.list.statusActiveNote') : t('admin.list.statusInactiveNote')}
      </AppText>
    </View>
  );
}

function Identity({ row, dim }: { row: CanteenRow; dim: boolean }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  return (
    <View style={styles.identity}>
      <View style={[styles.tile, dim ? styles.tileOff : null]}>
        <Icon name="store" color={dim ? 'textMuted' : 'primaryText'} />
      </View>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {row.name}
          </AppText>
          {dim ? <StatusPill label={t('admin.list.statusInactive')} tone="neutral" plain /> : null}
        </View>
        <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
          {row.location}
        </AppText>
        <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
          {t('admin.list.registeredSince', {
            date: formatShortDate(row.created_at, i18n.language),
          })}
        </AppText>
      </View>
    </View>
  );
}

function RegisterRow({
  row,
  index,
  wide,
  onOpen,
}: {
  row: CanteenRow;
  index: number;
  wide: boolean;
  onOpen: (row: CanteenRow) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const dim = !row.is_active;

  return (
    <FadeRise key={row.id} index={index}>
      <PressableScale
        accessibilityRole="link"
        accessibilityLabel={t('admin.list.rowA11y', {
          name: row.name,
          status: row.is_active ? t('admin.list.statusActive') : t('admin.list.statusInactive'),
          offers: row.active_listings,
        })}
        onPress={() => onOpen(row)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => [
          styles.row,
          wide ? styles.rowWide : styles.rowStacked,
          hovered || pressed ? styles.rowHover : null,
        ]}
      >
        {wide ? (
          <>
            <View style={styles.colIdentity}>
              <Identity row={row} dim={dim} />
            </View>
            <View style={styles.colStatus}>
              <Status row={row} />
            </View>
            <View style={styles.colOffers}>
              <Offers row={row} />
            </View>
            <View style={styles.colSignIn}>
              <LastSignIn row={row} />
            </View>
            <View style={styles.colAction}>
              <AppText variant="labelMd" color={hovered ? 'primaryText' : 'textMuted'}>
                {t('admin.list.view')}
              </AppText>
              <RowChevron hovered={hovered} />
            </View>
          </>
        ) : (
          <>
            <Identity row={row} dim={dim} />
            <View style={styles.stackedRow}>
              <View style={styles.stackedCell}>
                <Status row={row} />
              </View>
              <View style={styles.stackedCell}>
                <Offers row={row} />
              </View>
            </View>
            <View style={styles.stackedFoot}>
              <View style={styles.flex}>
                <AppText variant="captionXs" color="textMuted">
                  {t('admin.list.colLastSignIn')}
                </AppText>
                <LastSignIn row={row} />
              </View>
              <View style={styles.openAction}>
                <AppText variant="labelMd" color="primaryText">
                  {t('admin.list.view')}
                </AppText>
                <Icon name="chevron-right" size="sm" color="primaryText" />
              </View>
            </View>
          </>
        )}
      </PressableScale>
    </FadeRise>
  );
}

function RegisterHead() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.headRow} aria-hidden>
      <View style={styles.colIdentity}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {t('admin.list.colCanteen')}
        </AppText>
      </View>
      <View style={styles.colStatus}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {t('admin.list.colStatus')}
        </AppText>
      </View>
      <View style={styles.colOffers}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {t('admin.list.colListings')}
        </AppText>
      </View>
      <View style={styles.colSignIn}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {t('admin.list.colLastSignIn')}
        </AppText>
      </View>
      <View style={styles.colAction}>
        <AppText variant="captionXs" color="textMuted" style={styles.upper}>
          {t('admin.list.colAction')}
        </AppText>
      </View>
    </View>
  );
}

/** Daftar kantin: briefing, ruled status band, register rows and the add panel. */
export function AdminCanteenListScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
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
  const openOffers = rows.reduce((sum, r) => sum + r.active_listings, 0);
  const openPortions = rows.reduce((sum, r) => sum + r.active_portions, 0);
  const neverSignedIn = rows.filter((r) => !r.last_sign_in_at).length;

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

  const updatedAt = canteens.dataUpdatedAt
    ? t('admin.list.updatedAt', {
        time: formatTime(new Date(canteens.dataUpdatedAt).toISOString(), i18n.language),
      })
    : null;

  function onCreated({ created, password }: { created: CreatedCanteen; password: string }) {
    setCredentials({ loginId: created.loginId, password, kind: 'created' });
  }

  function clearFilters() {
    setSearch('');
    setFilter('all');
  }

  const band = [
    {
      key: 'registered',
      label: t('admin.list.metricRegistered'),
      value: rows.length,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.list.unitCanteen'),
      caption: t('admin.list.metricRegisteredCaption'),
    },
    {
      key: 'active',
      label: t('admin.list.metricActive'),
      value: counts.active,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.list.unitCanteen'),
      caption: t('admin.list.metricActiveCaption'),
      tone: 'success' as const,
    },
    {
      key: 'inactive',
      label: t('admin.list.metricInactive'),
      value: counts.inactive,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.list.unitCanteen'),
      caption: t('admin.list.metricInactiveCaption'),
    },
    {
      key: 'offers',
      label: t('admin.list.metricOffers'),
      value: openOffers,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.list.unitOffer'),
      caption: t('admin.list.metricOffersCaption', { count: openPortions }),
    },
  ];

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
      {canteens.isPending ? (
        <View style={styles.skeleton}>
          <Skeleton height={44} radius="md" />
          <Skeleton height={104} radius="lg" />
          <Skeleton height={68} radius="md" />
          <Skeleton height={240} radius="lg" />
        </View>
      ) : canteens.isError ? (
        <ErrorState message={rpcErrorText(t, canteens.error)} onRetry={() => canteens.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={t('admin.list.emptyTitle')}
          message={t('admin.list.emptyMessage')}
          icon="store"
          action={{ label: t('admin.list.add'), onPress: () => setAdding(true) }}
        />
      ) : (
        <>
          <FadeRise index={0}>
            <View style={styles.brief}>
              <AppText variant="titleMd" role="heading" aria-level={2} style={styles.briefText}>
                {t('admin.list.brief', {
                  registered: formatCount(rows.length, i18n.language),
                  active: formatCount(counts.active, i18n.language),
                  offers: formatCount(openOffers, i18n.language),
                })}
              </AppText>
              <View style={styles.metaRow}>
                <AppText variant="labelSm" color="textMuted">
                  {t('admin.list.briefMeta', {
                    count: openPortions,
                    portions: formatCount(openPortions, i18n.language),
                  })}
                </AppText>
                {neverSignedIn > 0 ? (
                  <>
                    <View style={styles.metaDot} />
                    <AppText variant="labelSm" color="primaryText">
                      {t('admin.list.briefNeverSignedIn', { count: neverSignedIn })}
                    </AppText>
                  </>
                ) : null}
                {updatedAt ? (
                  <>
                    <View style={styles.metaDot} />
                    <AppText variant="labelSm" color="textMuted">
                      {updatedAt}
                    </AppText>
                  </>
                ) : null}
              </View>
            </View>
          </FadeRise>

          <FadeRise index={1}>
            <MetricBand items={band} />
          </FadeRise>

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
              {search.length > 0 ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={t('admin.list.clearSearch')}
                  onPress={() => setSearch('')}
                  style={styles.clear}
                >
                  <Icon name="x" size="sm" color="textMuted" />
                </PressableScale>
              ) : null}
            </View>
            <JellyRadio
              label={t('admin.list.filters')}
              wrap
              gap={theme.spacing.xs}
              options={(['all', 'active', 'inactive'] as const).map((f) => ({
                value: f,
                label: t(
                  f === 'all'
                    ? 'admin.list.filterAll'
                    : f === 'active'
                      ? 'admin.list.filterActive'
                      : 'admin.list.filterInactive',
                  { count: counts[f] },
                ),
              }))}
              value={filter}
              onChange={setFilter}
            />
          </View>

          {visible.length === 0 ? (
            <EmptyState
              title={t('admin.list.noMatchTitle')}
              message={t('admin.list.noMatchMessage')}
              icon="search"
              action={{ label: t('admin.list.showAll'), onPress: clearFilters }}
            />
          ) : (
            <View style={styles.register} role="table" aria-label={t('admin.list.title')}>
              {wide ? <RegisterHead /> : null}
              {visible.map((row, index) => (
                <RegisterRow key={row.id} row={row} index={index} wide={wide} onOpen={open} />
              ))}
            </View>
          )}
        </>
      )}

      <CanteenFormPanel visible={adding} onClose={() => setAdding(false)} onCreated={onCreated} />
      <CredentialsDialog credentials={credentials} onDone={() => setCredentials(null)} />
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  skeleton: { gap: t.spacing.xl },
  brief: { gap: t.spacing.sm },
  briefText: { maxWidth: t.layout.maxFormWidth },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    flexWrap: 'wrap',
  },
  metaDot: {
    width: t.spacing.xs,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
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
  clear: {
    width: t.layout.icon.xl,
    height: t.layout.icon.xl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  register: { width: '100%' },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    paddingHorizontal: t.spacing.md,
    paddingBottom: t.spacing.md,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.text,
  },
  upper: { textTransform: 'uppercase' },
  row: {
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.lg,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
    borderRadius: t.radius.sm,
    minHeight: t.layout.tableRowMin,
  },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  rowStacked: { gap: t.spacing.md },
  rowHover: { backgroundColor: t.colors.surface },
  colIdentity: { flex: 3.2, minWidth: 0 },
  colStatus: { flex: 1.35, minWidth: 0 },
  colOffers: { flex: 1.55, minWidth: 0 },
  colSignIn: { flex: 1.35, minWidth: 0 },
  colAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: t.spacing.xs,
    width: t.layout.iconTile * 2,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  tile: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOff: { backgroundColor: t.colors.surfaceAlt },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  fact: { gap: t.spacing.xs / 2, minWidth: 0 },
  chevron: { alignItems: 'center', justifyContent: 'center' },
  stackedRow: { flexDirection: 'row', gap: t.spacing.lg, flexWrap: 'wrap' },
  stackedCell: { flexGrow: 1, flexShrink: 1, flexBasis: t.layout.statTileMin, minWidth: 0 },
  stackedFoot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.lg,
  },
  openAction: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
