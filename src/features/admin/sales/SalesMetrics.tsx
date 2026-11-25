import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { AppText, CountUp } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { SalesSummary } from './derive';

/**
 * The period's three recorded figures with their definitions on the surface. The total leads;
 * the two sources sit beside it on desktop and stack as labelled rows on phones. Nothing here
 * implies profit: the total caption says it is recorded sales.
 */
export function SalesMetrics({ summary }: { summary: SalesSummary }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const row = width >= theme.layout.wideBreakpoint;
  const count = (value: number) => formatCount(value, i18n.language);

  const regularCaption =
    summary.loggingCanteens > 0
      ? t('admin.sales.regularCaption', {
          count: summary.loggingCanteens,
          portions: count(summary.regularPortions),
        })
      : t('admin.sales.regularNoLogs');

  const rescueCaption = t('admin.sales.rescueCaption', {
    portions: count(summary.rescuePortions),
    orders: count(summary.rescueOrders),
  });

  if (row) {
    return (
      <View style={styles.band}>
        <View style={[styles.cell, styles.cellWide]}>
          <AppText variant="labelMd" color="textMuted">
            {t('admin.sales.totalRecorded')}
          </AppText>
          <CountUp
            value={summary.totalRevenue}
            format={formatRupiah}
            variant="metricXl"
            numberOfLines={1}
            adjustsFontSizeToFit
          />
          <AppText variant="labelSm" color="textMuted">
            {t('admin.sales.totalCaption')}
          </AppText>
        </View>
        <View style={[styles.cell, styles.cellWide, styles.divider]}>
          <View style={styles.labelRow}>
            <View style={styles.dotRescue} />
            <AppText variant="labelMd" color="textMuted">
              {t('admin.sales.colRescue')}
            </AppText>
          </View>
          <CountUp
            value={summary.rescueRevenue}
            format={formatRupiah}
            variant="metricLg"
            numberOfLines={1}
            adjustsFontSizeToFit
          />
          <AppText variant="labelSm" color="textMuted">
            {rescueCaption}
          </AppText>
        </View>
        <View style={[styles.cell, styles.cellWide, styles.divider]}>
          <View style={styles.labelRow}>
            <View style={styles.dotRegular} />
            <AppText variant="labelMd" color="textMuted">
              {t('admin.sales.colRegular')}
            </AppText>
          </View>
          <CountUp
            value={summary.regularRevenue}
            format={formatRupiah}
            variant="metricLg"
            numberOfLines={1}
            adjustsFontSizeToFit
          />
          <AppText variant="labelSm" color="textMuted">
            {regularCaption}
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <View style={styles.totalBlock}>
        <AppText variant="labelMd" color="textMuted">
          {t('admin.sales.totalRecorded')}
        </AppText>
        <CountUp
          value={summary.totalRevenue}
          format={formatRupiah}
          variant="metricXl"
          numberOfLines={1}
          adjustsFontSizeToFit
        />
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.totalCaption')}
        </AppText>
      </View>

      <View style={styles.splitBlock}>
        <View style={styles.labelRow}>
          <View style={styles.dotRescue} />
          <AppText variant="labelMd" color="textMuted">
            {t('admin.sales.colRescue')}
          </AppText>
        </View>
        <CountUp
          value={summary.rescueRevenue}
          format={formatRupiah}
          variant="metricLg"
          numberOfLines={1}
          adjustsFontSizeToFit
        />
        <AppText variant="labelSm" color="textMuted">
          {rescueCaption}
        </AppText>
      </View>

      <View style={styles.splitBlock}>
        <View style={styles.labelRow}>
          <View style={styles.dotRegular} />
          <AppText variant="labelMd" color="textMuted">
            {t('admin.sales.colRegular')}
          </AppText>
        </View>
        <CountUp
          value={summary.regularRevenue}
          format={formatRupiah}
          variant="metricLg"
          numberOfLines={1}
          adjustsFontSizeToFit
        />
        <AppText variant="labelSm" color="textMuted">
          {regularCaption}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  band: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: t.layout.hairline,
    borderBottomWidth: t.layout.hairline,
    borderColor: t.colors.border,
  },
  cell: { gap: t.spacing.sm, minWidth: 0 },
  cellWide: { flex: 1, paddingVertical: t.spacing.lg, paddingRight: t.spacing.xl },
  divider: {
    paddingLeft: t.spacing.xl,
    borderLeftWidth: t.layout.hairline,
    borderLeftColor: t.colors.border,
  },
  stack: { gap: t.spacing.xl },
  totalBlock: {
    gap: t.spacing.sm,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  splitBlock: {
    gap: t.spacing.sm,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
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
}));
