import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FadeIn,
  Icon,
  Loading,
  Screen,
  ScreenHeader,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { formatCount, formatDate, formatDecimal, formatWeekday } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { fetchPredictions, predictionKeys, type ItemPrediction } from './predictions';

export function PredictionsScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const predictions = useQuery({
    queryKey: predictionKeys.tomorrow,
    queryFn: fetchPredictions,
    retry: false,
    // Logs change at most a few times a day; "Hitung ulang" forces a fresh run.
    staleTime: 5 * 60_000,
  });

  return (
    <Screen>
      <ScreenHeader
        title={t('predictions.title')}
        subtitle={
          predictions.data
            ? t('predictions.subtitle', {
                date: formatDate(predictions.data.targetDate, i18n.language),
              })
            : undefined
        }
        back
      />
      {predictions.data ? (
        <Card tone="soft">
          <View style={styles.noteRow}>
            <Icon name="info" color="primary" />
            <AppText variant="caption" style={styles.flex}>
              {t('predictions.howItWorks', {
                weekday: formatWeekday(predictions.data.targetDate, i18n.language),
              })}
            </AppText>
          </View>
        </Card>
      ) : null}

      {predictions.isPending ? (
        <Loading />
      ) : predictions.isError ? (
        <ErrorState
          message={rpcErrorText(t, predictions.error)}
          onRetry={() => void predictions.refetch()}
        />
      ) : predictions.data.items.length === 0 ? (
        <EmptyState
          icon="sparkles"
          title={t('predictions.emptyTitle')}
          message={t('predictions.emptyMessage')}
        />
      ) : (
        <>
          <View style={styles.grid}>
            {predictions.data.items.map((item, index) => (
              <FadeIn key={item.menuItemId} index={index} style={styles.cell}>
                <PredictionCard
                  item={item}
                  weekday={formatWeekday(predictions.data.targetDate, i18n.language)}
                />
              </FadeIn>
            ))}
          </View>
          <Button
            label={t('predictions.refresh')}
            icon="refresh-cw"
            variant="secondary"
            onPress={() => void predictions.refetch()}
            loading={predictions.isFetching}
          />
        </>
      )}
    </Screen>
  );
}

function PredictionCard({ item, weekday }: { item: ItemPrediction; weekday: string }) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const p = item.prediction;
  // Round once so the plural form and the shown number always agree.
  const leftover = p ? Math.round(p.predictedLeftover * 100) / 100 : 0;
  const scale = p ? Math.max(p.suggestedProduction, leftover, 1) : 1;
  return (
    <Card testID={`prediction-${item.menuItemId}`}>
      <View style={styles.header}>
        <AppText variant="title3" role="heading" aria-level={2} style={styles.flex}>
          {item.name}
        </AppText>
        {p?.inputsSimulated ? <SimulatedBadge /> : null}
      </View>
      {p === null ? (
        <View style={styles.insufficient}>
          <Badge label={t('predictions.insufficientTitle')} tone="neutral" icon="info" />
          <AppText color="textMuted">{t('predictions.insufficientMessage')}</AppText>
        </View>
      ) : (
        <>
          <Bar
            label={t('predictions.production')}
            value={t('predictions.portions', {
              count: p.suggestedProduction,
              value: formatCount(p.suggestedProduction, i18n.language),
            })}
            ratio={p.suggestedProduction / scale}
            tone="primary"
          />
          <Bar
            label={t('predictions.leftover')}
            value={t('predictions.leftoverValue', {
              count: leftover,
              value: formatDecimal(leftover, i18n.language),
            })}
            ratio={leftover / scale}
            tone="accent"
          />
          <View
            style={styles.discount}
            accessible
            accessibilityLabel={t('canteen.summary.tileA11y', {
              label: t('predictions.discount'),
              value: t('predictions.percent', { percent: p.suggestedDiscountPercent }),
            })}
          >
            <AppText variant="caption" color="textMuted">
              {t('predictions.discount')}
            </AppText>
            <Badge
              label={t('predictions.percent', { percent: p.suggestedDiscountPercent })}
              tone="discount"
            />
          </View>
          <AppText variant="caption" color="textMuted">
            {p.usedFallback
              ? t('predictions.samplesFallback', { count: p.sampleCount, weekday })
              : t('predictions.samplesWeekday', { count: p.sampleCount, weekday })}
          </AppText>
          {p.sampleCount < 3 ? (
            <View style={styles.caution}>
              <Icon name="triangle-alert" color="warning" size="sm" />
              <AppText
                variant="caption"
                color="warning"
                style={styles.flex}
                testID={`prediction-caution-${item.menuItemId}`}
              >
                {t('predictions.lowConfidence')}
              </AppText>
            </View>
          ) : null}
          <Button
            label={t('predictions.useInListing')}
            icon="store"
            variant="ghost"
            accessibilityLabel={t('predictions.useInListingA11y', { name: item.name })}
            onPress={() =>
              router.push({
                pathname: '/canteen/listing/new',
                params: {
                  menuItemId: item.menuItemId,
                  discountPercent: String(p.suggestedDiscountPercent),
                },
              })
            }
          />
        </>
      )}
    </Card>
  );
}

/** A labelled horizontal bar built from Views (no chart library). */
function Bar({
  label,
  value,
  ratio,
  tone,
}: {
  label: string;
  value: string;
  ratio: number;
  tone: 'primary' | 'accent';
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View
      style={styles.bar}
      accessible
      accessibilityLabel={t('canteen.summary.tileA11y', { label, value })}
    >
      <View style={styles.barText}>
        <AppText variant="caption" color="textMuted">
          {label}
        </AppText>
        <AppText variant="bodyStrong">{value}</AppText>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            tone === 'accent' ? styles.fillAccent : null,
            { width: `${Math.max(0, Math.min(1, ratio)) * 100}%` },
          ]}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  noteRow: { flexDirection: 'row', gap: t.spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.lg },
  cell: { flexGrow: 1, flexBasis: t.layout.listingCardMin },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  insufficient: { gap: t.spacing.sm },
  bar: { gap: t.spacing.xs },
  barText: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  track: {
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primary },
  // Orange marks the leftover (waste to rescue), matching its use for discount and urgency.
  fillAccent: { backgroundColor: t.colors.accentBright },
  discount: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  caution: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xs },
}));
