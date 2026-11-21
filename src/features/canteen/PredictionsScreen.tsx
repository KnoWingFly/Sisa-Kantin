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
  FadeRise,
  Icon,
  Loading,
  MetricRow,
  PhotoThumb,
  Screen,
  ResponsiveGrid,
  StatusChip,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate, formatPortions, formatWeekday } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  fetchMenu,
  fetchRecentLeftovers,
  type MenuItem,
  type RecentLeftover,
} from './api';
import { PlainHeader } from './PlainHeader';
import { fetchPredictions, predictionKeys, type ItemPrediction } from './predictions';

/** Prediksi besok: one row-card per active menu item (DESIGN.md section 11). */
export function PredictionsScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const predictions = useQuery({
    queryKey: predictionKeys.tomorrow,
    queryFn: fetchPredictions,
    retry: false,
    // Logs change at most a few times a day; "Hitung ulang" forces a fresh run.
    staleTime: 5 * 60_000,
  });
  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });
  const itemIds = predictions.data?.items.map((i) => i.menuItemId) ?? [];
  const recent = useQuery({
    queryKey: ['canteen', 'recent-leftovers', itemIds],
    queryFn: () => fetchRecentLeftovers(itemIds, HISTORY_DAYS),
    enabled: itemIds.length > 0,
  });
  const byId = new Map((menu.data ?? []).map((item) => [item.id, item]));
  const weekday = predictions.data ? formatWeekday(predictions.data.targetDate, i18n.language) : '';

  return (
    <Screen padded={false} safeTop={false} testID="canteen-predictions">
      <PlainHeader
        back
        title={t('predictions.title')}
        hint={
          predictions.data
            ? t('predictions.subtitle', {
                date: formatDate(predictions.data.targetDate, i18n.language),
              })
            : undefined
        }
      />
      <View style={styles.body}>
        {predictions.data ? (
          <Card tone="soft">
            <View style={styles.note}>
              <Icon name="info" color="primaryText" size="md" />
              <AppText variant="labelMd" style={styles.flex}>
                {t('predictions.howItWorks', { weekday })}
              </AppText>
            </View>
          </Card>
        ) : null}

        {predictions.isPending ? (
          <Loading />
        ) : predictions.isError ? (
          <ErrorState
            message={rpcErrorText(t, predictions.error)}
            onRetry={() => predictions.refetch()}
          />
        ) : predictions.data.items.length === 0 ? (
          <EmptyState
            icon="sparkles"
            title={t('predictions.emptyTitle')}
            message={t('predictions.emptyMessage')}
          />
        ) : (
          <>
            <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={2}>
              {predictions.data.items.map((item, index) => (
                <FadeRise key={item.menuItemId} index={index}>
                  <PredictionCard
                    item={item}
                    menuItem={byId.get(item.menuItemId) ?? null}
                    history={recent.data?.get(item.menuItemId) ?? []}
                  />
                </FadeRise>
              ))}
            </ResponsiveGrid>
            <Button
              label={t('predictions.refresh')}
              icon="refresh-cw"
              variant="secondary"
              onPress={() => void predictions.refetch()}
              loading={predictions.isFetching}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

function PredictionCard({
  item,
  menuItem,
  history,
}: {
  item: ItemPrediction;
  menuItem: MenuItem | null;
  history: RecentLeftover[];
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const p = item.prediction;
  // Round once so the shown number and the plural form agree. Rounding is display
  // only: the API and the database keep the exact values.
  const leftover = p ? Math.round(p.predictedLeftover * 100) / 100 : 0;
  // The quantile range is shown only when both ends exist and differ after rounding.
  const low = p && p.predictedLow != null ? Math.round(p.predictedLow) : null;
  const high = p && p.predictedHigh != null ? Math.round(p.predictedHigh) : null;
  const maeText =
    p && typeof p.backtestMae === 'number'
      ? Math.round(p.backtestMae) === 0
        ? t('predictions.maeLessThanOne')
        : t('predictions.maeAbout', { mae: formatPortions(p.backtestMae) })
      : null;
  return (
    <Card testID={`prediction-${item.menuItemId}`}>
      <View style={styles.head}>
        <PhotoThumb
          variant="thumb"
          path={menuItem?.photo_path}
          label={item.name}
          category={menuItem?.category}
        />
        <View style={styles.headText}>
          <AppText variant="titleMd" role="heading" aria-level={2} numberOfLines={2}>
            {item.name}
          </AppText>
          {p ? (
            <AppText variant="labelSm" color="textMuted">
              {t('predictions.basedOn', { count: p.sampleCount })}
            </AppText>
          ) : null}
        </View>
        {p?.inputsSimulated ? (
          <Badge label={t('predictions.simulated')} tone="neutral" icon="flask-conical" />
        ) : null}
      </View>
      {p === null ? (
        <View style={styles.insufficient}>
          <StatusChip label={t('predictions.insufficientTitle')} tone="neutral" icon="info" />
          <AppText variant="labelMd" color="textMuted">
            {t('predictions.insufficientMessage')}
          </AppText>
        </View>
      ) : (
        <View style={styles.metrics}>
          <MetricRow
            variant="bare"
            metrics={[
              {
                label: t('predictions.leftover'),
                value: formatPortions(leftover),
                caption: t('canteen.summary.unitPortion'),
              },
              {
                label: t('predictions.production'),
                value: formatPortions(p.suggestedProduction),
                caption: t('canteen.summary.unitPortion'),
              },
              {
                label: t('predictions.discount'),
                value: t('predictions.percent', { percent: p.suggestedDiscountPercent }),
              },
            ]}
          />
          {low !== null && high !== null && low !== high ? (
            <AppText
              variant="labelSm"
              color="textMuted"
              testID={`prediction-range-${item.menuItemId}`}
            >
              {t('predictions.range', { low: String(low), high: String(high) })}
            </AppText>
          ) : null}
          <AppText
            variant="labelSm"
            color="textMuted"
            testID={`prediction-caption-${item.menuItemId}`}
          >
            {maeText !== null
              ? t('predictions.captionBacktest', {
                  leftover: formatPortions(leftover),
                  mae: maeText,
                  count: p.sampleCount,
                })
              : t('predictions.captionRough', {
                  leftover: formatPortions(leftover),
                })}
          </AppText>
          <Histogram
            history={history}
            predicted={leftover}
            label={t('predictions.histogramA11y')}
          />
          {p.sampleCount < 3 ? (
            <View style={styles.caution}>
              <Icon name="triangle-alert" color="urgency" size="sm" />
              <AppText
                variant="labelSm"
                color="urgency"
                style={styles.flex}
                testID={`prediction-caution-${item.menuItemId}`}
              >
                {t('predictions.lowConfidence')}
              </AppText>
            </View>
          ) : null}
          <Button
            label={t('predictions.useDiscount')}
            icon="store"
            variant="secondary"
            accessibilityLabel={t('predictions.useDiscountA11y', { name: item.name })}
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
        </View>
      )}
    </Card>
  );
}

/** HISTORY_DAYS most recent logged leftovers (oldest first) and the predicted one as the last bar. */
const HISTORY_DAYS = 4;

function Histogram({
  history,
  predicted,
  label,
}: {
  history: RecentLeftover[];
  predicted: number;
  label: string;
}) {
  const styles = useStyles();
  const bars = [...history]
    .reverse()
    .map((h) => ({ key: h.log_date, value: h.leftover, predicted: false }));
  bars.push({ key: 'predicted', value: predicted, predicted: true });
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <View style={styles.histogram} accessible accessibilityLabel={label}>
      {bars.map((b) => (
        <View key={b.key} style={styles.barSlot} aria-hidden>
          <View
            style={[
              styles.bar,
              b.predicted ? styles.barPredicted : null,
              { flexGrow: 0, height: `${Math.max(8, Math.round((b.value / max) * 100))}%` },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
  list: { gap: t.spacing.md },
  note: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  headText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  insufficient: { gap: t.spacing.sm, alignItems: 'flex-start', marginTop: t.spacing.md },
  metrics: { gap: t.spacing.md, marginTop: t.spacing.md },
  histogram: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.sm,
    height: t.layout.thumbSize,
    paddingHorizontal: t.spacing.md,
  },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: t.radius.badge, backgroundColor: t.colors.surfaceAlt },
  barPredicted: { backgroundColor: t.colors.primaryBright },
  caution: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
