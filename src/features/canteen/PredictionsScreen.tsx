import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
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

  const back = (
    <Button
      label={t('common.back')}
      variant="link"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/canteen'))}
    />
  );

  return (
    <Screen>
      {back}
      <Title
        subtitle={
          predictions.data
            ? t('predictions.subtitle', {
                date: formatDate(predictions.data.targetDate, i18n.language),
              })
            : undefined
        }
      >
        {t('predictions.title')}
      </Title>
      {predictions.data ? (
        <Text style={styles.note}>
          {t('predictions.howItWorks', {
            weekday: formatWeekday(predictions.data.targetDate, i18n.language),
          })}
        </Text>
      ) : null}

      {predictions.isPending ? (
        <Loading />
      ) : predictions.isError ? (
        <ErrorState
          message={rpcErrorText(t, predictions.error)}
          onRetry={() => void predictions.refetch()}
        />
      ) : predictions.data.items.length === 0 ? (
        <EmptyState title={t('predictions.emptyTitle')} message={t('predictions.emptyMessage')} />
      ) : (
        <>
          {predictions.data.items.map((item) => (
            <PredictionCard
              key={item.menuItemId}
              item={item}
              weekday={formatWeekday(predictions.data.targetDate, i18n.language)}
            />
          ))}
          <Button
            label={t('predictions.refresh')}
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
  return (
    <View style={styles.card} testID={`prediction-${item.menuItemId}`}>
      <View style={styles.header}>
        <Text style={styles.name} role="heading" aria-level={2}>
          {item.name}
        </Text>
        {p?.inputsSimulated ? <SimulatedBadge /> : null}
      </View>
      {p === null ? (
        <View style={styles.insufficient}>
          <Text style={styles.body}>{t('predictions.insufficientTitle')}</Text>
          <Text style={styles.muted}>{t('predictions.insufficientMessage')}</Text>
        </View>
      ) : (
        <>
          <Metric
            label={t('predictions.leftover')}
            value={t('predictions.leftoverValue', {
              count: leftover,
              value: formatDecimal(leftover, i18n.language),
            })}
          />
          <Metric
            label={t('predictions.production')}
            value={t('predictions.portions', {
              count: p.suggestedProduction,
              value: formatCount(p.suggestedProduction, i18n.language),
            })}
          />
          <Metric
            label={t('predictions.discount')}
            value={t('predictions.percent', { percent: p.suggestedDiscountPercent })}
          />
          <Text style={styles.muted}>
            {p.usedFallback
              ? t('predictions.samplesFallback', { count: p.sampleCount, weekday })
              : t('predictions.samplesWeekday', { count: p.sampleCount, weekday })}
          </Text>
          {p.sampleCount < 3 ? (
            <Text style={styles.caution} testID={`prediction-caution-${item.menuItemId}`}>
              {t('predictions.lowConfidence')}
            </Text>
          ) : null}
          <Button
            label={t('predictions.useInListing')}
            variant="secondary"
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
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View
      style={styles.metric}
      accessible
      accessibilityLabel={t('canteen.summary.tileA11y', { label, value })}
    >
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  note: { ...t.type.caption, color: t.colors.textMuted },
  card: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  name: { ...t.type.title3, color: t.colors.text, flexShrink: 1 },
  insufficient: { gap: t.spacing.xs },
  metric: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
  value: { ...t.type.label, color: t.colors.text },
  body: { ...t.type.body, color: t.colors.text },
  muted: { ...t.type.caption, color: t.colors.textMuted },
  caution: { ...t.type.caption, color: t.colors.accent },
}));
