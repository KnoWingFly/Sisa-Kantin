import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  Icon,
  Loading,
  PressableScale,
  Toast,
  type IconName,
} from '@/components';
import { formatCount, formatDateTime, formatRupiah, formatShortDate } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { adminKeys, fetchCanteen, fetchHistory, type CanteenDetail } from './api';
import { AdminPage } from './AdminPage';
import { CanteenFormPanel } from './CanteenFormPanel';
import { CredentialsDialog } from './CredentialsDialog';
import { HistoryTimeline } from './canteens/HistoryTimeline';
import { MetricBand } from './canteens/MetricBand';
import { TopMenus } from './canteens/TopMenus';
import { WeeklyBars } from './canteens/WeeklyBars';
import { relativeTime } from './relativeTime';
import { ResetPasswordDialog } from './ResetPasswordDialog';
import { StatusPill } from './StatusPill';
import { ToggleActiveDialog } from './ToggleActiveDialog';

type Tab = 'summary' | 'account' | 'history';
type Credentials = { loginId: string; password: string; kind: 'created' | 'reset' };

const TABS: readonly Tab[] = ['summary', 'account', 'history'];
const TAB_KEYS = { summary: 'tabSummary', account: 'tabAccount', history: 'tabHistory' } as const;

function SectionHead({ title, subtitle }: { title: string; subtitle: string }) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHead}>
      <AppText variant="titleLg" role="heading" aria-level={3}>
        {title}
      </AppText>
      <AppText variant="labelMd" color="textMuted">
        {subtitle}
      </AppText>
    </View>
  );
}

function Status({ canteen }: { canteen: CanteenDetail }) {
  const { t } = useTranslation();
  return (
    <StatusPill
      label={canteen.is_active ? t('admin.list.statusActive') : t('admin.list.statusInactive')}
      tone={canteen.is_active ? 'success' : 'neutral'}
    />
  );
}

function HealthLine({ canteen }: { canteen: CanteenDetail }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const parts = [
    canteen.is_active ? t('admin.detail.healthActive') : t('admin.detail.healthInactive'),
  ];
  if (canteen.is_active) {
    parts.push(
      canteen.active_listings > 0
        ? t('admin.detail.healthOffers', { count: canteen.active_listings })
        : t('admin.detail.healthNoOffers'),
    );
  }
  if (canteen.pending_orders > 0) {
    parts.push(t('admin.detail.healthPending', { count: canteen.pending_orders }));
  }
  if (!canteen.last_sign_in_at) parts.push(t('admin.detail.healthNeverSignedIn'));

  return (
    <View style={styles.health}>
      <View
        style={[
          styles.healthDot,
          { backgroundColor: canteen.is_active ? theme.colors.success : theme.colors.textMuted },
        ]}
      />
      <AppText
        variant="labelMd"
        color={canteen.is_active ? 'text' : 'textMuted'}
        style={styles.flexShrink}
      >
        {parts.join(' · ')}
      </AppText>
    </View>
  );
}

type NoticeProps = {
  icon: IconName;
  tone: keyof ColorTokens;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void; icon?: IconName };
};

function Notice({ icon, tone, title, body, action }: NoticeProps) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.notice}>
      <View style={[styles.noticeIcon, { backgroundColor: theme.colors[tone] }]}>
        <Icon name={icon} color="textMuted" />
      </View>
      <View style={styles.noticeBody}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {body}
        </AppText>
      </View>
      {action ? (
        <Button
          label={action.label}
          icon={action.icon}
          variant="secondary"
          size="compact"
          onPress={action.onPress}
        />
      ) : null}
    </View>
  );
}

/** Detail kantin: identity dossier, health line, actionable notice, tabs and real metrics. */
export function AdminCanteenDetailScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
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

  async function copyLogin() {
    if (!canteen) return;
    try {
      await Clipboard.setStringAsync(canteen.login_id);
      setToast(t('admin.detail.copied'));
    } catch {
      // Clipboard unavailable: the value stays selectable on screen.
    }
  }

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

  const notice = canteen
    ? !canteen.is_active
      ? {
          icon: 'ban' as IconName,
          tone: 'dangerSoft' as keyof ColorTokens,
          title: t('admin.detail.inactiveTitle'),
          body: t('admin.detail.inactiveBody'),
          action: {
            label: t('admin.detail.reactivate'),
            onPress: () => setToggling(true),
            icon: 'rotate-ccw' as IconName,
          },
        }
      : !canteen.has_account
        ? {
            icon: 'user-x' as IconName,
            tone: 'surfaceAlt' as keyof ColorTokens,
            title: t('admin.detail.noAccountTitle'),
            body: t('admin.detail.noAccountBody'),
          }
        : !canteen.last_sign_in_at
          ? {
              icon: 'key-round' as IconName,
              tone: 'primarySoft' as keyof ColorTokens,
              title: t('admin.detail.neverSignedInTitle'),
              body: t('admin.detail.neverSignedInBody'),
              action: {
                label: t('admin.detail.resetPassword'),
                onPress: () => setResetting(true),
                icon: 'key-round' as IconName,
              },
            }
          : canteen.active_listings === 0
            ? {
                icon: 'store' as IconName,
                tone: 'surfaceAlt' as keyof ColorTokens,
                title: t('admin.detail.noOffersTitle'),
                body: t('admin.detail.noOffersBody'),
              }
            : null
    : null;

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
          <ErrorState message={rpcErrorText(t, query.error)} onRetry={() => query.refetch()} />
        )
      ) : canteen ? (
        <>
          <FadeRise index={0}>
            <View style={styles.identityCard}>
              <View style={styles.identityTop}>
                <View style={[styles.thumb, canteen.is_active ? null : styles.thumbOff]}>
                  <Icon
                    name="store"
                    size="xl"
                    color={canteen.is_active ? 'primaryText' : 'textMuted'}
                  />
                </View>
                <View style={styles.identityBody}>
                  <View style={styles.titleRow}>
                    <AppText variant="metricLg" role="heading" aria-level={2}>
                      {canteen.name}
                    </AppText>
                    <Status canteen={canteen} />
                  </View>
                  <AppText variant="bodyMedium" color="textMuted">
                    {canteen.location}
                  </AppText>
                  <HealthLine canteen={canteen} />
                </View>
                <View style={styles.actions}>
                  <Button
                    label={t('admin.detail.edit')}
                    icon="pencil"
                    variant="secondary"
                    size="compact"
                    onPress={() => setEditing(true)}
                  />
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={
                      canteen.is_active
                        ? t('admin.detail.deactivate')
                        : t('admin.detail.reactivate')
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
                    <AppText
                      variant="bodyStrong"
                      color={canteen.is_active ? 'dangerText' : 'success'}
                    >
                      {canteen.is_active
                        ? t('admin.detail.deactivate')
                        : t('admin.detail.reactivate')}
                    </AppText>
                  </PressableScale>
                </View>
              </View>

              <View style={styles.facts}>
                <View style={styles.fact}>
                  <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                    {t('admin.detail.loginId')}
                  </AppText>
                  <View style={styles.factRow}>
                    <AppText variant="bodyMedium" selectable numberOfLines={1} style={styles.flex}>
                      {canteen.login_id}
                    </AppText>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={t('admin.detail.copyA11y')}
                      onPress={() => void copyLogin()}
                      style={styles.copy}
                    >
                      <Icon name="copy" size="xs" color="primaryText" />
                      <AppText variant="labelSm" color="primaryText">
                        {t('admin.detail.copy')}
                      </AppText>
                    </PressableScale>
                  </View>
                </View>
                <View style={styles.fact}>
                  <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                    {t('admin.detail.registeredSince')}
                  </AppText>
                  <AppText variant="bodyMedium">
                    {formatShortDate(canteen.created_at, i18n.language)}
                  </AppText>
                </View>
                <View style={styles.fact}>
                  <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                    {t('admin.detail.lastSignIn')}
                  </AppText>
                  <AppText variant="bodyMedium">
                    {canteen.last_sign_in_at
                      ? relativeTime(canteen.last_sign_in_at, i18n.language)
                      : t('admin.list.neverSignedIn')}
                  </AppText>
                  {canteen.last_sign_in_at ? (
                    <AppText variant="captionXs" color="textMuted">
                      {formatDateTime(canteen.last_sign_in_at, i18n.language)}
                    </AppText>
                  ) : null}
                </View>
              </View>
            </View>
          </FadeRise>

          {notice ? (
            <FadeRise index={1}>
              <Notice {...notice} />
            </FadeRise>
          ) : null}

          <View style={styles.tabs} role="tablist" aria-label={t('admin.detail.tabs')}>
            {TABS.map((value) => {
              const selected = tab === value;
              return (
                <PressableScale
                  key={value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(value)}
                  style={[
                    styles.tab,
                    {
                      borderBottomColor: selected ? theme.colors.primary : theme.colors.bg,
                    },
                  ]}
                >
                  <AppText variant="bodyStrong" color={selected ? 'primaryText' : 'textMuted'}>
                    {t(`admin.detail.${TAB_KEYS[value]}`)}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>

          <FadeSwap swapKey={tab}>
            {tab === 'summary' ? <SummaryTab canteen={canteen} /> : null}
            {tab === 'account' ? (
              <AccountTab
                canteen={canteen}
                onCopy={() => void copyLogin()}
                onReset={() => setResetting(true)}
              />
            ) : null}
            {tab === 'history' ? <HistoryTab canteenId={canteen.id} /> : null}
          </FadeSwap>

          <CanteenFormPanel
            visible={editing}
            canteen={{
              id: canteen.id,
              name: canteen.name,
              location: canteen.location,
              loginId: canteen.login_id,
              isActive: canteen.is_active,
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

function SummaryTab({ canteen }: { canteen: CanteenDetail }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.adminBoardBreakpoint;
  const weekTotal = canteen.weekly_portions.reduce((sum, day) => sum + day.portions, 0);

  const metrics = [
    {
      key: 'menu',
      label: t('admin.detail.menuActive'),
      value: canteen.active_menu_items,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.detail.unitMenu'),
      caption: t('admin.detail.menuActiveCaption'),
    },
    {
      key: 'listings',
      label: t('admin.detail.listingsActive'),
      value: canteen.active_listings,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.detail.unitOffer'),
      caption: t('admin.detail.listingsCaption', { count: canteen.active_portions }),
    },
    {
      key: 'pending',
      label: t('admin.detail.pendingOrders'),
      value: canteen.pending_orders,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.detail.unitPortion'),
      caption: t('admin.detail.pendingCaption'),
    },
    {
      key: 'saved',
      label: t('admin.detail.portionsSaved'),
      value: canteen.portions_saved,
      format: (n: number) => formatCount(n, i18n.language),
      unit: t('admin.detail.unitPortion'),
      caption: t('admin.detail.portionsSavedCaption'),
      tone: 'success' as const,
    },
    {
      key: 'rupiah',
      label: t('admin.detail.rupiahSaved'),
      value: canteen.rupiah_saved,
      format: formatRupiah,
      caption: t('admin.detail.rupiahSavedCaption'),
      tone: 'primaryText' as const,
    },
  ];

  return (
    <View style={styles.summary}>
      <FadeRise index={0}>
        <MetricBand items={metrics} />
      </FadeRise>
      <View style={[styles.columns, wide ? styles.columnsWide : null]}>
        <FadeRise index={1} style={wide ? styles.colWide : undefined}>
          <View style={styles.section}>
            <SectionHead
              title={t('admin.detail.weeklyTrend')}
              subtitle={
                weekTotal > 0
                  ? t('admin.detail.weeklyTrendSummary', {
                      count: weekTotal,
                      portions: formatCount(weekTotal, i18n.language),
                    })
                  : t('admin.detail.weeklyTrendEmpty')
              }
            />
            <WeeklyBars days={canteen.weekly_portions} />
          </View>
        </FadeRise>
        <FadeRise index={2} style={wide ? styles.colNarrow : undefined}>
          <View style={styles.section}>
            <SectionHead
              title={t('admin.detail.topItems')}
              subtitle={t('admin.detail.topItemsSubtitle')}
            />
            <TopMenus items={canteen.top_items} />
          </View>
        </FadeRise>
      </View>
    </View>
  );
}

function AccountTab({
  canteen,
  onCopy,
  onReset,
}: {
  canteen: CanteenDetail;
  onCopy: () => void;
  onReset: () => void;
}) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  if (!canteen.has_account) {
    return (
      <EmptyState
        title={t('admin.detail.noAccount')}
        message={t('admin.detail.noAccountBody')}
        icon="user-x"
      />
    );
  }
  return (
    <Card padding="xl">
      <View style={styles.accountHead}>
        <View style={styles.accountIcon}>
          <Icon name="users" size="lg" color="primaryText" />
        </View>
        <View style={styles.flex}>
          <AppText variant="titleLg" role="heading" aria-level={3}>
            {t('admin.detail.accountCardTitle')}
          </AppText>
          <AppText variant="labelMd" color="textMuted">
            {t('admin.detail.accountCardSubtitle')}
          </AppText>
        </View>
        <Status canteen={canteen} />
      </View>

      <View style={styles.accountLogin}>
        <View style={styles.flex}>
          <AppText variant="captionXs" color="textMuted" style={styles.upper}>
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
          onPress={onCopy}
        />
      </View>

      <View style={styles.accountFacts}>
        <View style={styles.fact}>
          <AppText variant="captionXs" color="textMuted" style={styles.upper}>
            {t('admin.detail.status')}
          </AppText>
          <Status canteen={canteen} />
        </View>
        <View style={styles.fact}>
          <AppText variant="captionXs" color="textMuted" style={styles.upper}>
            {t('admin.detail.lastSignIn')}
          </AppText>
          <AppText variant="bodyMedium">
            {canteen.last_sign_in_at
              ? formatDateTime(canteen.last_sign_in_at, i18n.language)
              : t('admin.list.neverSignedIn')}
          </AppText>
        </View>
        <View style={styles.fact}>
          <AppText variant="captionXs" color="textMuted" style={styles.upper}>
            {t('admin.detail.registeredSince')}
          </AppText>
          <AppText variant="bodyMedium">
            {formatShortDate(canteen.created_at, i18n.language)}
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

function HistoryTab({ canteenId }: { canteenId: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const history = useQuery({
    queryKey: adminKeys.history(canteenId),
    queryFn: () => fetchHistory(canteenId),
  });
  if (history.isPending) return <Loading />;
  if (history.isError) {
    return (
      <ErrorState message={rpcErrorText(t, history.error)} onRetry={() => history.refetch()} />
    );
  }
  if (history.data.length === 0) {
    return <EmptyState title={t('admin.detail.historyEmpty')} icon="history" />;
  }
  return (
    <View style={styles.section}>
      <SectionHead
        title={t('admin.detail.historyTitle')}
        subtitle={t('admin.detail.historySubtitle')}
      />
      <HistoryTimeline rows={history.data} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  flexShrink: { flexShrink: 1 },
  upper: { textTransform: 'uppercase' },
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
  identityCard: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
    ...t.elevation,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
  },
  thumb: {
    width: t.layout.adminThumb,
    height: t.layout.adminThumb,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbOff: { backgroundColor: t.colors.surfaceAlt },
  identityBody: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.headerTitleMin,
    minWidth: 0,
    gap: t.spacing.xs,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, flexWrap: 'wrap' },
  health: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  healthDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
  },
  actions: { flexDirection: 'row', gap: t.spacing.sm, flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.layout.buttonHeightCompact,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.pill,
  },
  actionDanger: { backgroundColor: t.colors.dangerSoft },
  actionSuccess: { backgroundColor: t.colors.successSoft },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.xl,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  fact: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.statTileMin,
    minWidth: 0,
    gap: t.spacing.xs / 2,
  },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    flexWrap: 'wrap',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.border,
  },
  noticeIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBody: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  tabs: {
    flexDirection: 'row',
    gap: t.spacing.xl,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
  },
  tab: {
    paddingVertical: t.spacing.md,
    borderBottomWidth: t.layout.hairline * 2,
  },
  summary: { gap: t.spacing.xxl },
  columns: { gap: t.spacing.xxl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xxl },
  colWide: { flex: 2, minWidth: 0 },
  colNarrow: { flex: 1, minWidth: 0 },
  section: { gap: t.spacing.md, minWidth: 0 },
  sectionHead: { gap: t.spacing.xs / 2 },
  accountHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, flexWrap: 'wrap' },
  accountIcon: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountLogin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
    backgroundColor: t.colors.surfaceAlt,
    borderRadius: t.radius.input,
    padding: t.spacing.lg,
  },
  accountFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xl },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.input,
    padding: t.spacing.md,
  },
}));
