import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  PressableScale,
  Toast,
} from '@/components';
import { formatCount, formatDateTime, formatRupiah, formatWeekday } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { adminKeys, fetchCanteen, fetchHistory, type CanteenDetail, type HistoryRow } from './api';
import { AdminPage } from './AdminPage';
import { CanteenFormPanel } from './CanteenFormPanel';
import { CredentialsDialog } from './CredentialsDialog';
import { relativeTime } from './relativeTime';
import { ResetPasswordDialog } from './ResetPasswordDialog';
import { StatusPill } from './StatusPill';
import { ToggleActiveDialog } from './ToggleActiveDialog';

type Tab = 'summary' | 'account' | 'history';
type Credentials = { loginId: string; password: string; kind: 'created' | 'reset' };

const WEEKDAY_CHARS = 3;
const TABS: readonly Tab[] = ['summary', 'account', 'history'];
const TAB_KEYS = { summary: 'tabSummary', account: 'tabAccount', history: 'tabHistory' } as const;

/** Detail kantin: header card with actions, tabs Ringkasan, Akun and Riwayat perubahan. */
export function AdminCanteenDetailScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const canteenId = typeof id === 'string' ? id : '';
  const [tab, setTab] = useState<Tab>('summary');
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const query = useQuery({
    queryKey: adminKeys.canteen(canteenId),
    queryFn: () => fetchCanteen(canteenId),
    enabled: canteenId !== '',
  });
  const canteen = query.data;

  const topBar = (
    <View style={styles.topBar}>
      <PressableScale
        accessibilityRole="link"
        accessibilityLabel={t('admin.detail.back')}
        onPress={() => router.replace('/admin/canteens')}
        style={styles.back}
      >
        <Icon name="arrow-left" color="primaryText" />
        <AppText variant="bodyStrong" color="primaryText">
          {t('admin.detail.back')}
        </AppText>
      </PressableScale>
      {canteen ? (
        <View style={styles.crumbs}>
          <AppText variant="labelMd" color="textMuted">
            {t('admin.detail.breadcrumbRoot')} /
          </AppText>
          <AppText variant="labelMd" color="text" numberOfLines={1}>
            {canteen.name}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <AdminPage
      title={canteen?.name ?? t('nav.canteens')}
      topBar={topBar}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        rpcErrorCode(query.error) === 'CANTEEN_NOT_FOUND' ? (
          <EmptyState
            title={t('admin.detail.notFoundTitle')}
            message={t('errors.CANTEEN_NOT_FOUND')}
            icon="store"
          />
        ) : (
          <ErrorState message={rpcErrorText(t, query.error)} onRetry={() => void query.refetch()} />
        )
      ) : canteen ? (
        <>
          <View style={styles.header}>
            <View style={styles.thumb}>
              <Icon
                name="store"
                size="xl"
                color={canteen.is_active ? 'primaryText' : 'textMuted'}
              />
            </View>
            <View style={styles.headerBody}>
              <View style={styles.titleRow}>
                <AppText
                  variant="metricLg"
                  role="heading"
                  aria-level={2}
                  numberOfLines={2}
                  style={styles.flexShrink}
                >
                  {canteen.name}
                </AppText>
                <StatusPill
                  label={
                    canteen.is_active
                      ? t('admin.list.statusActive')
                      : t('admin.list.statusInactive')
                  }
                  tone={canteen.is_active ? 'success' : 'neutral'}
                />
              </View>
              <AppText color="textMuted">{canteen.location}</AppText>
              <View style={styles.loginRow}>
                <Icon name="key-round" size="sm" color="textMuted" />
                <AppText variant="labelMd" color="textMuted">
                  {t('admin.detail.loginId')}: {canteen.login_id}
                </AppText>
              </View>
            </View>
            <View style={styles.actions}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('admin.detail.edit')}
                onPress={() => setEditing(true)}
                style={[styles.action, styles.actionNeutral]}
              >
                <Icon name="pencil" size="md" />
                <AppText variant="bodyStrong">{t('admin.detail.edit')}</AppText>
              </PressableScale>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={
                  canteen.is_active ? t('admin.detail.deactivate') : t('admin.detail.reactivate')
                }
                onPress={() => setToggling(true)}
                style={[
                  styles.action,
                  canteen.is_active ? styles.actionDanger : styles.actionSuccess,
                ]}
              >
                <Icon
                  name={canteen.is_active ? 'ban' : 'rotate-ccw'}
                  size="md"
                  color={canteen.is_active ? 'dangerText' : 'success'}
                />
                <AppText variant="bodyStrong" color={canteen.is_active ? 'dangerText' : 'success'}>
                  {canteen.is_active ? t('admin.detail.deactivate') : t('admin.detail.reactivate')}
                </AppText>
              </PressableScale>
            </View>
          </View>

          <View style={styles.tabs} role="tablist" aria-label={t('admin.detail.tabs')}>
            {TABS.map((value) => (
              <PressableScale
                key={value}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === value }}
                onPress={() => setTab(value)}
                style={[styles.tab, tab === value ? styles.tabOn : null]}
              >
                <AppText variant="bodyStrong" color={tab === value ? 'onPrimary' : 'textMuted'}>
                  {t(`admin.detail.${TAB_KEYS[value]}`)}
                </AppText>
              </PressableScale>
            ))}
          </View>

          {tab === 'summary' ? <SummaryTab canteen={canteen} /> : null}
          {tab === 'account' ? (
            <AccountTab
              canteen={canteen}
              onReset={() => setResetting(true)}
              onCopied={() => setToast(t('admin.detail.copied'))}
            />
          ) : null}
          {tab === 'history' ? <HistoryTab canteenId={canteen.id} /> : null}

          <CanteenFormPanel
            visible={editing}
            canteen={{
              id: canteen.id,
              name: canteen.name,
              location: canteen.location,
              loginId: canteen.login_id,
            }}
            onClose={() => setEditing(false)}
            onSaved={() => setToast(t('admin.toast.updated'))}
          />
          <ResetPasswordDialog
            visible={resetting}
            canteenId={canteen.id}
            canteenName={canteen.name}
            loginId={canteen.login_id}
            onClose={() => setResetting(false)}
            onReset={({ loginId, password }) =>
              setCredentials({ loginId, password, kind: 'reset' })
            }
          />
          <ToggleActiveDialog
            visible={toggling}
            canteen={canteen}
            onClose={() => setToggling(false)}
            onDone={(active) =>
              setToast(active ? t('admin.toggle.reactivated') : t('admin.toggle.deactivated'))
            }
          />
          <CredentialsDialog credentials={credentials} onDone={() => setCredentials(null)} />
        </>
      ) : null}
      {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}
    </AdminPage>
  );
}

type MetricTone = 'plain' | 'success' | 'primary';

function Metric({
  label,
  value,
  unit,
  caption,
  tone = 'plain',
}: {
  label: string;
  value: string;
  unit?: string;
  caption: string;
  tone?: MetricTone;
}) {
  const styles = useStyles();
  const fg: keyof ColorTokens =
    tone === 'success' ? 'success' : tone === 'primary' ? 'primaryText' : 'text';
  return (
    <View
      style={[
        styles.metric,
        tone === 'success'
          ? styles.metricSuccess
          : tone === 'primary'
            ? styles.metricPrimary
            : null,
      ]}
    >
      <AppText variant="labelMd" color={tone === 'plain' ? 'textMuted' : fg}>
        {label}
      </AppText>
      <View style={styles.valueRow}>
        <AppText variant="metricLg" color={fg}>
          {value}
        </AppText>
        {unit ? (
          <AppText variant="labelMd" color={tone === 'plain' ? 'textMuted' : fg}>
            {unit}
          </AppText>
        ) : null}
      </View>
      <AppText variant="labelSm" color={tone === 'plain' ? 'textMuted' : fg}>
        {caption}
      </AppText>
    </View>
  );
}

function SummaryTab({ canteen }: { canteen: CanteenDetail }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const most = Math.max(1, ...canteen.weekly_portions.map((d) => d.portions));
  const days = canteen.weekly_portions;
  const todayIndex = days.length - 1;
  return (
    <>
      <Card padding="xl">
        <AppText variant="titleLg" role="heading">
          {t('admin.detail.metrics')}
        </AppText>
        <View style={styles.metrics}>
          <Metric
            label={t('admin.detail.menuActive')}
            value={formatCount(canteen.active_menu_items, i18n.language)}
            unit={t('admin.detail.unitMenu')}
            caption={t('admin.detail.menuActiveCaption')}
          />
          <Metric
            label={t('admin.detail.listingsActive')}
            value={formatCount(canteen.active_listings, i18n.language)}
            unit={t('admin.detail.unitOffer')}
            caption={t('admin.detail.listingsCaption', { count: canteen.active_portions })}
          />
          <Metric
            label={t('admin.detail.portionsSaved')}
            value={formatCount(canteen.portions_saved, i18n.language)}
            unit={t('admin.detail.unitPortion')}
            caption={t('admin.detail.portionsSavedCaption')}
            tone="success"
          />
          <Metric
            label={t('admin.detail.rupiahSaved')}
            value={formatRupiah(canteen.rupiah_saved)}
            caption={t('admin.detail.rupiahSavedCaption')}
            tone="primary"
          />
        </View>
      </Card>
      <View style={[styles.twoCol, wide ? styles.twoColWide : null]}>
        <Card padding="xl" style={wide ? styles.colWide : undefined}>
          <AppText variant="titleLg" role="heading">
            {t('admin.detail.weeklyTrend')}
          </AppText>
          <AppText variant="labelMd" color="textMuted">
            {t('admin.detail.weeklyTrendSubtitle')}
          </AppText>
          <View style={styles.chart}>
            {days.map((d, index) => (
              <View
                key={d.day}
                style={styles.chartCol}
                accessible
                accessibilityLabel={t('admin.detail.barA11y', {
                  day: formatWeekday(d.day, i18n.language),
                  count: d.portions,
                })}
              >
                <View style={styles.barArea}>
                  <View
                    style={[
                      styles.chartBar,
                      d.portions === 0
                        ? styles.barEmpty
                        : index === todayIndex
                          ? styles.barToday
                          : styles.barPast,
                      {
                        height: Math.max(
                          theme.layout.adminBarMin,
                          (d.portions / most) * theme.layout.adminChartHeight,
                        ),
                      },
                    ]}
                  />
                </View>
                <AppText
                  variant="captionXs"
                  color={index === todayIndex ? 'primaryText' : 'textMuted'}
                >
                  {formatWeekday(d.day, i18n.language).slice(0, WEEKDAY_CHARS)}
                </AppText>
              </View>
            ))}
          </View>
        </Card>
        <Card padding="xl" style={wide ? styles.colNarrow : undefined}>
          <AppText variant="titleLg" role="heading">
            {t('admin.detail.topItems')}
          </AppText>
          <AppText variant="labelMd" color="textMuted">
            {t('admin.detail.topItemsSubtitle')}
          </AppText>
          {canteen.top_items.length === 0 ? (
            <AppText color="textMuted">{t('admin.detail.topItemsEmpty')}</AppText>
          ) : (
            <View style={styles.topList}>
              {canteen.top_items.map((item, index) => (
                <View key={item.name} style={styles.topRow}>
                  <View style={styles.rank}>
                    <AppText variant="labelMd" color="primaryText">
                      {index + 1}
                    </AppText>
                  </View>
                  <AppText variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                    {item.name}
                  </AppText>
                  <AppText variant="labelMd" color="success">
                    {t('admin.detail.itemPortions', { count: item.portions })}
                  </AppText>
                </View>
              ))}
            </View>
          )}
        </Card>
      </View>
    </>
  );
}

function AccountTab({
  canteen,
  onReset,
  onCopied,
}: {
  canteen: CanteenDetail;
  onReset: () => void;
  onCopied: () => void;
}) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  async function copy() {
    try {
      await Clipboard.setStringAsync(canteen.login_id);
      onCopied();
    } catch {
      // Clipboard unavailable: the ID login stays selectable on screen.
    }
  }
  if (!canteen.has_account) {
    return <EmptyState title={t('admin.detail.noAccount')} icon="user-x" />;
  }
  return (
    <Card padding="xl">
      <View style={styles.accountRow}>
        <View style={styles.flex}>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.detail.accountLoginId')}
          </AppText>
          <AppText variant="titleMd" selectable>
            {canteen.login_id}
          </AppText>
        </View>
        <Button
          label={t('admin.detail.copy')}
          accessibilityLabel={t('admin.detail.copyA11y')}
          icon="copy"
          variant="secondary"
          size="compact"
          onPress={() => void copy()}
        />
      </View>
      <View style={styles.accountRow}>
        <View style={styles.flex}>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.detail.status')}
          </AppText>
          <StatusPill
            label={
              canteen.is_active ? t('admin.list.statusActive') : t('admin.list.statusInactive')
            }
            tone={canteen.is_active ? 'success' : 'neutral'}
          />
        </View>
        <View style={styles.flex}>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.detail.lastSignIn')}
          </AppText>
          <AppText variant="bodyMedium">
            {canteen.last_sign_in_at
              ? formatDateTime(canteen.last_sign_in_at, i18n.language)
              : t('admin.list.neverSignedIn')}
          </AppText>
        </View>
      </View>
      <View style={styles.note}>
        <Icon name="users" color="primaryText" />
        <AppText variant="labelMd" style={styles.flex}>
          {t('admin.detail.sharedNote')}
        </AppText>
      </View>
      <Button
        label={t('admin.detail.resetPassword')}
        icon="key-round"
        variant="secondary"
        onPress={onReset}
        align="start"
        size="compact"
      />
    </Card>
  );
}

function describe(row: HistoryRow, t: TFunction): string {
  const d = row.details;
  switch (row.action) {
    case 'canteen_created':
      return t('admin.detail.actionCreated');
    case 'canteen_updated': {
      const before = d.before as { name?: unknown } | undefined;
      const after = d.after as { name?: unknown } | undefined;
      const text = t('admin.detail.actionUpdated');
      return typeof before?.name === 'string' &&
        typeof after?.name === 'string' &&
        before.name !== after.name
        ? `${text}: ${t('admin.detail.updatedDetail', { before: before.name, after: after.name })}`
        : text;
    }
    case 'canteen_deactivated': {
      const text = t('admin.detail.actionDeactivated');
      return typeof d.closed_listings === 'number' && typeof d.cancelled_orders === 'number'
        ? `${text}: ${t('admin.detail.deactivatedDetail', { listings: d.closed_listings, orders: d.cancelled_orders })}`
        : text;
    }
    case 'canteen_reactivated':
      return t('admin.detail.actionReactivated');
    case 'password_reset':
      return t('admin.detail.actionPasswordReset');
  }
}

function HistoryTab({ canteenId }: { canteenId: string }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const history = useQuery({
    queryKey: adminKeys.history(canteenId),
    queryFn: () => fetchHistory(canteenId),
  });
  if (history.isPending) return <Loading />;
  if (history.isError) {
    return (
      <ErrorState message={rpcErrorText(t, history.error)} onRetry={() => void history.refetch()} />
    );
  }
  if (history.data.length === 0) {
    return <EmptyState title={t('admin.detail.historyEmpty')} icon="history" />;
  }
  return (
    <Card padding="xl">
      {history.data.map((row, index) => (
        <View key={row.id} style={styles.timeline}>
          <View style={styles.rail}>
            <View style={styles.dot} />
            {index < history.data.length - 1 ? <View style={styles.line} /> : null}
          </View>
          <View style={styles.flex}>
            <AppText>
              <AppText variant="bodyStrong">
                {row.actor_name ?? t('admin.detail.actorUnknown')}
              </AppText>{' '}
              {describe(row, t)}
            </AppText>
            <AppText variant="labelSm" color="textMuted">
              {relativeTime(row.created_at, i18n.language)}
            </AppText>
          </View>
        </View>
      ))}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, gap: t.spacing.xs, minWidth: 0 },
  flexShrink: { flexShrink: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.layout.minTouchTarget,
  },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, flexShrink: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xl,
    flexWrap: 'wrap',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sheet,
    padding: t.spacing.xl,
    ...t.floating,
  },
  thumb: {
    width: t.layout.adminThumb,
    height: t.layout.adminThumb,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Grows beside the thumbnail on wide screens; wraps under it on phones instead of overflowing.
  headerBody: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.headerTitleMin,
    minWidth: 0,
    gap: t.spacing.xs,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, flexWrap: 'wrap' },
  loginRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  actions: { flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.layout.buttonHeightCompact,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.pill,
  },
  actionNeutral: { backgroundColor: t.colors.surfaceAlt },
  actionDanger: { backgroundColor: t.colors.dangerSoft },
  actionSuccess: { backgroundColor: t.colors.successSoft },
  tabs: { flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' },
  tab: {
    minHeight: t.layout.buttonHeightCompact - t.spacing.xs,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: t.colors.primary },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.lg, marginTop: t.spacing.lg },
  metric: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    flexBasis: t.layout.statTileMin + t.spacing.xxxl,
    gap: t.spacing.xs,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surfaceAlt,
  },
  metricSuccess: { backgroundColor: t.colors.successSoft },
  metricPrimary: { backgroundColor: t.colors.primarySoft },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs, flexWrap: 'wrap' },
  twoCol: { gap: t.spacing.lg },
  twoColWide: { flexDirection: 'row', alignItems: 'flex-start' },
  colWide: { flex: 2 },
  colNarrow: { flex: 1 },
  chart: {
    flexDirection: 'row',
    gap: t.spacing.md,
    marginTop: t.spacing.xl,
    alignItems: 'flex-end',
  },
  chartCol: { flex: 1, alignItems: 'center', gap: t.spacing.sm },
  barArea: {
    height: t.layout.adminChartHeight,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  chartBar: { width: '100%', maxWidth: t.layout.adminBarWidth, borderRadius: t.radius.pill },
  barPast: { backgroundColor: t.colors.primaryBright, opacity: t.opacity.faint },
  barToday: { backgroundColor: t.colors.primary },
  barEmpty: { backgroundColor: t.colors.surfaceAlt },
  topList: { gap: t.spacing.sm, marginTop: t.spacing.md },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  rank: {
    width: t.layout.icon.xl,
    height: t.layout.icon.xl,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: t.spacing.lg,
    marginBottom: t.spacing.lg,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
    marginBottom: t.spacing.lg,
  },
  timeline: { flexDirection: 'row', gap: t.spacing.md, minHeight: t.layout.minTouchTarget },
  rail: { alignItems: 'center', width: t.spacing.md },
  dot: {
    width: t.spacing.md,
    height: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    marginTop: t.spacing.xs,
  },
  line: { flex: 1, width: t.layout.hairline * 2, backgroundColor: t.colors.border },
}));
