import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import type { SalesSummary } from './derive';
import { SplitRail } from './SplitRail';

/**
 * The two sales sources as a composition rail plus permanent definitions. Percentages are shares
 * of the recorded rupiah in the selected period; the amounts themselves are in the band above, so
 * this section explains rather than repeats.
 */
export function SalesSources({ summary }: { summary: SalesSummary }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const rescuePercent = Math.round(summary.rescueShare * 100);
  const regularPercent = Math.round(summary.regularShare * 100);

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText variant="titleLg" role="heading">
          {t('admin.sales.sourcesTitle')}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.sourcesHint')}
        </AppText>
      </View>

      <SplitRail rescue={summary.rescueRevenue} regular={summary.regularRevenue} />

      <View style={[styles.legend, wide ? styles.legendWide : null]}>
        <View style={styles.legendItem}>
          <View style={styles.legendHead}>
            <View style={styles.dotRescue} />
            <AppText variant="labelMd" style={styles.flex}>
              {t('admin.sales.colRescue')}
            </AppText>
            <AppText variant="bodyStrong" style={styles.percent}>
              {t('admin.sales.percent', { percent: rescuePercent })}
            </AppText>
          </View>
          <AppText variant="labelSm" color="textMuted">
            {t('admin.sales.rescueDefinition')}
          </AppText>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.legendHead}>
            <View style={styles.dotRegular} />
            <AppText variant="labelMd" style={styles.flex}>
              {t('admin.sales.colRegular')}
            </AppText>
            <AppText variant="bodyStrong" style={styles.percent}>
              {t('admin.sales.percent', { percent: regularPercent })}
            </AppText>
          </View>
          <AppText variant="labelSm" color="textMuted">
            {summary.loggingCanteens > 0
              ? t('admin.sales.regularDefinition')
              : t('admin.sales.regularNoLogs')}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md },
  head: { gap: t.spacing.xs / 2 },
  legend: { gap: t.spacing.lg },
  legendWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xxl },
  legendItem: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  percent: { fontVariant: ['tabular-nums'] },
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
