import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, CountUp, FloatingSummaryCard } from '@/components';
import { formatCount, formatRupiah, formatShortDate } from '@/lib/format';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles } from '@/theme';

import type { ImpactOverview } from './api';
import { Sprout } from './Sprout';

type ImpactHeroProps = {
  overview: ImpactOverview;
};

/**
 * The garden hero: all-time money saved, when the garden started, and the three honest totals.
 * The potted sprout grows in once and keeps swaying; it never covers the amount on any width.
 */
export function ImpactHero({ overview }: ImpactHeroProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { wide } = useBreakpoint();
  const stats = [
    {
      key: 'portions',
      value: overview.portions_saved,
      label: t('impact.portions'),
    },
    {
      key: 'orders',
      value: overview.picked_up_orders,
      label: t('impact.orders'),
    },
    {
      key: 'canteens',
      value: overview.canteens_helped,
      label: t('impact.statCanteens'),
    },
  ];

  return (
    <FloatingSummaryCard style={styles.card} testID="impact-hero">
      <View style={[styles.top, wide ? styles.topWide : null]}>
        <View style={[styles.copy, wide ? styles.copyWide : null]}>
          <AppText variant="captionXs" color="textMuted" style={styles.kicker}>
            {t('impact.heroKicker')}
          </AppText>
          <CountUp
            value={overview.rupiah_saved}
            format={formatRupiah}
            variant="metricXl"
            color="text"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.amount}
            testID="impact-rupiah"
          />
          <View style={styles.meta}>
            {overview.first_pickup_at ? (
              <AppText variant="labelSm" color="textMuted">
                {t('impact.grownSince', {
                  date: formatShortDate(overview.first_pickup_at, i18n.language),
                })}
              </AppText>
            ) : null}
            {overview.first_pickup_at ? <View style={styles.dot} aria-hidden /> : null}
            <AppText variant="labelSm" color="textMuted">
              {t('impact.portionsBig', { count: overview.portions_saved })}
            </AppText>
          </View>
        </View>
        <View style={styles.sprout}>
          <Sprout wide={wide} />
        </View>
      </View>

      <View style={styles.stats}>
        {stats.map((stat, index) => (
          <View
            key={stat.key}
            style={[
              styles.stat,
              index === 0 ? styles.statFirst : null,
              index > 0 ? styles.statDivider : null,
            ]}
          >
            <CountUp
              value={stat.value}
              format={(value) => formatCount(value, i18n.language)}
              variant="titleMd"
              color="text"
            />
            <AppText variant="captionXs" color="textMuted" numberOfLines={2}>
              {stat.label}
            </AppText>
          </View>
        ))}
      </View>
    </FloatingSummaryCard>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.spacing.lg },
  top: { position: 'relative', minHeight: t.layout.impactSproutHeight },
  topWide: { minHeight: t.layout.impactSproutWideHeight },
  copy: {
    gap: t.spacing.xs / 2,
    paddingRight: t.layout.impactSproutWidth - t.spacing.xs,
  },
  copyWide: { paddingRight: t.layout.impactSproutWideWidth - t.spacing.xs },
  kicker: { textTransform: 'uppercase' },
  amount: { marginTop: t.spacing.xs / 2 },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs / 2,
    marginTop: t.spacing.xs / 2,
  },
  dot: {
    width: t.spacing.xs / 2,
    height: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  sprout: { position: 'absolute', top: 0, right: 0 },
  stats: {
    flexDirection: 'row',
    paddingTop: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderTopColor: t.colors.borderInput,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    gap: t.spacing.xs / 2,
    paddingLeft: t.spacing.md,
  },
  statFirst: { paddingLeft: 0 },
  statDivider: {
    borderLeftWidth: t.layout.hairline,
    borderLeftColor: t.colors.border,
  },
}));
