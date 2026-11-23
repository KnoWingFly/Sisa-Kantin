import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Badge, Button, CountUp, FloatingSummaryCard, Icon, Skeleton } from '@/components';
import { formatPortions } from '@/lib/format';
import { makeStyles } from '@/theme';

import { RangeBand } from './RangeBand';
import type { ForecastSummary } from './summary';

type PlanCardProps = {
  summary: ForecastSummary | null;
  pending: boolean;
  error: boolean;
  onHowToRead: () => void;
};

/**
 * The screen's one floating card: tomorrow in one answer. Total leftover is the hero, the usual
 * range sits under it, then production and menu counts. The method lives in the why sheet.
 */
export function PlanCard({ summary, pending, error, onHowToRead }: PlanCardProps) {
  const styles = useStyles();
  const { t } = useTranslation();

  if (error) return null;

  if (pending || summary === null) {
    return (
      <View aria-hidden>
        <FloatingSummaryCard testID="prediction-plan">
          <Skeleton width={140} height={16} />
          <Skeleton width={180} height={40} />
          <Skeleton width="70%" height={14} />
          <Skeleton width="100%" height={6} radius="pill" />
          <Skeleton width={200} height={14} />
          <View style={styles.figures}>
            <Skeleton width="45%" height={28} />
            <Skeleton width="45%" height={28} />
          </View>
        </FloatingSummaryCard>
      </View>
    );
  }

  const hasPredictions = summary.predictedCount > 0;
  const hasRange = summary.totalLow !== null && summary.totalHigh !== null;

  return (
    <FloatingSummaryCard testID="prediction-plan">
      <View style={styles.kickerRow}>
        <View style={styles.kicker}>
          <Icon name="chef-hat" size="sm" color="primaryText" />
          <AppText variant="labelMd" color="primaryText">
            {t('predictions.planKicker')}
          </AppText>
        </View>
        {summary.allSimulated ? (
          <Badge label={t('predictions.simulated')} tone="neutral" icon="flask-conical" />
        ) : null}
      </View>

      {hasPredictions ? (
        <>
          <View style={styles.hero}>
            <View style={styles.heroValue}>
              <CountUp
                value={summary.totalLeftover}
                format={formatPortions}
                variant="metricXl"
                color="text"
              />
              <AppText variant="titleMd" color="textMuted">
                {t('canteen.summary.unitPortion')}
              </AppText>
            </View>
            <AppText variant="body" color="textMuted">
              {t('predictions.planLeftoverCaption')}
            </AppText>
          </View>

          {hasRange && summary.totalLow !== null && summary.totalHigh !== null ? (
            <View style={styles.range}>
              <RangeBand
                low={summary.totalLow}
                high={summary.totalHigh}
                point={summary.totalLeftover}
                label={t('predictions.planRangeA11y', {
                  low: summary.totalLow,
                  high: summary.totalHigh,
                })}
              />
              <AppText variant="labelSm" color="textMuted">
                {t('predictions.rangePlain', {
                  low: summary.totalLow,
                  high: summary.totalHigh,
                })}
              </AppText>
            </View>
          ) : (
            <AppText variant="labelSm" color="textMuted">
              {t('predictions.planRangeUnavailable')}
            </AppText>
          )}

          <View style={styles.figures}>
            <View style={styles.figure}>
              <AppText variant="captionXs" color="textMuted">
                {t('predictions.planCook')}
              </AppText>
              <View style={styles.figureValue}>
                <AppText variant="titleLg" style={styles.tabular}>
                  {formatPortions(summary.totalProduction)}
                </AppText>
                <AppText variant="body" color="textMuted">
                  {t('canteen.summary.unitPortion')}
                </AppText>
              </View>
            </View>
            <View style={styles.divider} aria-hidden />
            <View style={styles.figure}>
              <AppText variant="captionXs" color="textMuted">
                {t('predictions.planMenus')}
              </AppText>
              <View style={styles.figureValue}>
                <AppText variant="titleLg" style={styles.tabular}>
                  {formatPortions(summary.predictedCount)}
                </AppText>
                <AppText variant="labelSm" color="textMuted">
                  {t('predictions.planMenusCaption', { total: summary.totalCount })}
                </AppText>
              </View>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.empty}>
          <AppText variant="titleMd" role="heading" aria-level={2}>
            {t('predictions.planEmpty')}
          </AppText>
          <AppText variant="body" color="textMuted">
            {t('predictions.planEmptyHint')}
          </AppText>
        </View>
      )}

      {summary.insufficientCount > 0 ? (
        <View style={styles.insufficientLine}>
          <Icon name="info" size="sm" color="textMuted" />
          <AppText variant="labelSm" color="textMuted" style={styles.flex}>
            {t('predictions.planInsufficient', { count: summary.insufficientCount })}
          </AppText>
        </View>
      ) : null}

      <Button
        label={t('predictions.howToRead')}
        icon="circle-help"
        variant="link"
        size="compact"
        onPress={onHowToRead}
      />
    </FloatingSummaryCard>
  );
}

const useStyles = makeStyles((t) => ({
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  hero: { gap: t.spacing.xs / 2 },
  heroValue: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  range: { gap: t.spacing.sm },
  figures: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: t.spacing.md,
    paddingTop: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  figure: { flex: 1, gap: t.spacing.xs / 2, minWidth: 0 },
  figureValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: t.spacing.xs,
    flexWrap: 'wrap',
  },
  divider: {
    width: t.layout.hairline,
    backgroundColor: t.colors.border,
    alignSelf: 'stretch',
  },
  empty: { gap: t.spacing.xs },
  insufficientLine: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xs },
  flex: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
}));
