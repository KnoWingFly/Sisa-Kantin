import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  CountUp,
  ErrorState,
  FadeSwap,
  SegmentedControl,
  Skeleton,
} from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import type { SalesCanteen, SalesReport } from '../api';
import { menusFor, totalOf, type SalesSummary, type TopKind } from './derive';
import { SplitRail } from './SplitRail';
import { TopMenusList } from './TopMenusList';

const TOP_MENU_LIMIT = 10;

function LegendRow({
  tone,
  label,
  value,
  percent,
  definition,
}: {
  tone: 'rescue' | 'regular';
  label: string;
  /** Already formatted; a missing production log shows text instead of a false rupiah zero. */
  value: string;
  percent: string | null;
  definition: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.legendRow}>
      <View style={styles.legendHead}>
        <View style={tone === 'rescue' ? styles.dotRescue : styles.dotRegular} />
        <AppText variant="labelMd" style={styles.flex}>
          {label}
        </AppText>
        <AppText variant="bodyStrong" style={styles.money}>
          {value}
        </AppText>
        {percent ? (
          <AppText variant="captionXs" color="textMuted" style={styles.percent}>
            {percent}
          </AppText>
        ) : null}
      </View>
      <AppText variant="labelSm" color="textMuted">
        {definition}
      </AppText>
    </View>
  );
}

function CanteenSummary({ row }: { row: SalesCanteen }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const total = totalOf(row);
  const rescuePercent = total > 0 ? Math.round((row.revenue / total) * 100) : 0;
  const regularPortion = total > 0 && row.has_logs ? row.logged_revenue / total : 0;
  const regularPercent = Math.round(regularPortion * 100);

  return (
    <View style={styles.summary}>
      <View style={styles.summaryValue}>
        <AppText variant="labelMd" color="textMuted">
          {t('admin.sales.totalRecorded')}
        </AppText>
        <CountUp value={total} format={formatRupiah} variant="metricLg" numberOfLines={1} />
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.totalCaption')}
        </AppText>
      </View>

      <SplitRail rescue={row.revenue} regular={row.has_logs ? row.logged_revenue : 0} />

      <View style={styles.legend}>
        <LegendRow
          tone="rescue"
          label={t('admin.sales.colRescue')}
          value={formatRupiah(row.revenue)}
          percent={total > 0 ? t('admin.sales.percent', { percent: rescuePercent }) : null}
          definition={t('admin.sales.rescueDefinition')}
        />
        <LegendRow
          tone="regular"
          label={t('admin.sales.colRegular')}
          value={row.has_logs ? formatRupiah(row.logged_revenue) : t('admin.sales.noLogsTag')}
          percent={
            row.has_logs && total > 0 ? t('admin.sales.percent', { percent: regularPercent }) : null
          }
          definition={
            row.has_logs ? t('admin.sales.regularDefinition') : t('admin.sales.regularNoLogs')
          }
        />
      </View>
    </View>
  );
}

type CanteenSalesPanelProps = {
  /** rail: beside the ledger on wide screens. panel: inside the admin SidePanel on narrow screens. */
  variant: 'rail' | 'panel';
  /** Null means the campus-wide ranking. */
  canteen: SalesCanteen | null;
  /** Campus totals, for the campus header and for consistency when no canteen is selected. */
  summary: SalesSummary;
  report: SalesReport | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  kind: TopKind;
  onKindChange: (kind: TopKind) => void;
  /** Present only when a canteen is open in the rail; returns to the campus ranking. */
  onShowCampus?: () => void;
};

/**
 * The menu ranking with its scope stated. A selected canteen also shows its recorded total and the
 * two-source split with both definitions, so the panel does not depend on the page behind it on
 * phones. Loading, error and empty states are handled here; the RPC caps the list at ten.
 */
export function CanteenSalesPanel({
  variant,
  canteen,
  summary,
  report,
  loading,
  error,
  onRetry,
  kind,
  onKindChange,
  onShowCampus,
}: CanteenSalesPanelProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const menus = menusFor(report, kind);
  const scope = canteen ? 'canteen' : 'campus';
  const scopeId = canteen?.canteen_id ?? 'campus';

  return (
    <View style={styles.root}>
      {variant === 'rail' ? (
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="titleLg" role="heading">
              {t('admin.sales.topTitle')}
            </AppText>
            <AppText variant="labelSm" color="textMuted">
              {canteen ? t('admin.sales.topFor', { name: canteen.name }) : t('admin.sales.topAll')}
            </AppText>
          </View>
          {canteen && onShowCampus ? (
            <Button
              label={t('admin.sales.clearFilter')}
              variant="secondary"
              size="compact"
              onPress={onShowCampus}
            />
          ) : null}
        </View>
      ) : null}

      {canteen ? <CanteenSummary key={canteen.canteen_id} row={canteen} /> : null}

      {variant === 'panel' ? (
        <View style={styles.headerText}>
          <AppText variant="titleLg" role="heading">
            {t('admin.sales.topTitle')}
          </AppText>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.sales.panelScope', {
              portions: formatCount(
                canteen
                  ? canteen.portions + (canteen.has_logs ? canteen.logged_portions : 0)
                  : summary.rescuePortions + summary.regularPortions,
                i18n.language,
              ),
            })}
          </AppText>
        </View>
      ) : null}

      <SegmentedControl
        label={t('admin.sales.topKindLabel')}
        options={[
          { value: 'all', label: t('admin.sales.topKindAll'), testID: 'sales-top-all' },
          { value: 'rescue', label: t('admin.sales.topKindRescue'), testID: 'sales-top-rescue' },
        ]}
        value={kind}
        onChange={onKindChange}
      />
      <AppText variant="captionXs" color="textMuted">
        {t('admin.sales.topCap', { max: TOP_MENU_LIMIT })}
      </AppText>

      <FadeSwap swapKey={`${kind}-${scopeId}`}>
        {loading ? (
          <View style={styles.skeleton}>
            <Skeleton height={56} radius="md" />
            <Skeleton height={56} radius="md" />
            <Skeleton height={56} radius="md" />
          </View>
        ) : error ? (
          <ErrorState message={rpcErrorText(t, error)} onRetry={onRetry} />
        ) : (
          <TopMenusList key={`${kind}-${scopeId}`} menus={menus} scope={scope} kind={kind} />
        )}
      </FadeSwap>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md, minWidth: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  headerText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  summary: {
    gap: t.spacing.md,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.lg,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
  },
  summaryValue: { gap: t.spacing.xs },
  legend: { gap: t.spacing.md },
  legendRow: { gap: t.spacing.xs / 2 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  money: { fontVariant: ['tabular-nums'] },
  percent: { fontVariant: ['tabular-nums'], minWidth: t.spacing.xxxl },
  dotRescue: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.salesRescue,
  },
  dotRegular: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.salesRegular,
  },
  skeleton: { gap: t.spacing.md, paddingTop: t.spacing.sm },
}));
