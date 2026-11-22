import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  IconButton,
  ResponsiveGrid,
  Screen,
  ScreenHeader,
  Skeleton,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  canteenKeys,
  fetchMenu,
  fetchRecentLogs,
  type MenuItem,
} from './api';
import { DecisionCard } from './prediction/DecisionCard';
import { PlanCard } from './prediction/PlanCard';
import { WhySheet, type WhyItem } from './prediction/WhySheet';
import { summarizePredictions } from './prediction/summary';
import { fetchPredictions, predictionKeys, type ItemPrediction } from './predictions';

/** The last logged days shown on each card. */
const HISTORY_DAYS = 4;

type WhyState =
  | { mode: 'general' }
  | { mode: 'item'; item: ItemPrediction; targetDate: string };

/**
 * Prediksi besok (DESIGN.md section 11): tomorrow as a plan, not a dashboard. The plan card answers
 * the day first; each menu then gets one decision (leftover, production, a concrete discount) and
 * the method lives in an on-demand sheet.
 */
export function PredictionsScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const [why, setWhy] = useState<WhyState | null>(null);
  // The sheet keeps its content through the closing animation: `why` holds the last choice,
  // `whyOpen` only decides visibility.
  const [whyOpen, setWhyOpen] = useState(false);
  const openWhy = (next: WhyState) => {
    setWhy(next);
    setWhyOpen(true);
  };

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
  const itemIds = predictions.data?.items.map((item) => item.menuItemId) ?? [];
  const recent = useQuery({
    queryKey: ['canteen', 'recent-logs', itemIds],
    queryFn: () => fetchRecentLogs(itemIds, HISTORY_DAYS),
    enabled: itemIds.length > 0,
  });
  const byId = new Map<string, MenuItem>((menu.data ?? []).map((item) => [item.id, item]));
  const summary = predictions.data ? summarizePredictions(predictions.data.items) : null;
  const whyItem: WhyItem | null =
    why?.mode === 'item' && why.item.prediction !== null
      ? {
          name: why.item.name,
          prediction: why.item.prediction,
          history: recent.data?.get(why.item.menuItemId) ?? [],
          targetDate: why.targetDate,
        }
      : null;

  const refresh = () => {
    void predictions.refetch();
    void menu.refetch();
  };

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={predictions.isRefetching || menu.isRefetching || recent.isRefetching}
      onRefresh={refresh}
      testID="canteen-predictions"
    >
      <ScreenHeader
        variant="card"
        back
        eyebrow={
          predictions.data ? formatDate(predictions.data.targetDate, i18n.language) : undefined
        }
        title={t('predictions.title')}
        subtitle={t('predictions.headerHint')}
        action={
          <IconButton
            icon="refresh-cw"
            tone="hero"
            accessibilityLabel={t('predictions.refreshA11y')}
            disabled={predictions.isFetching}
            onPress={() => void predictions.refetch()}
          />
        }
      />

      <View style={styles.body}>
        {predictions.isPending ? (
          <>
            <PlanCard summary={null} pending error={false} onHowToRead={() => undefined} />
            <ResponsiveGrid
              minItemWidth={theme.layout.predictionCardMin}
              maxColumns={3}
              testID="prediction-skeletons"
            >
              {[0, 1].map((index) => (
                <PredictionSkeleton key={index} />
              ))}
            </ResponsiveGrid>
          </>
        ) : predictions.isError ? (
          <ErrorState
            message={rpcErrorText(t, predictions.error)}
            onRetry={() => void predictions.refetch()}
          />
        ) : predictions.data.items.length === 0 ? (
          <EmptyState
            icon="utensils"
            title={t('predictions.emptyTitle')}
            message={t('predictions.emptyMessage')}
            action={{
              label: t('predictions.emptyAction'),
              onPress: () => router.push('/canteen/menu/new'),
            }}
          />
        ) : (
          <>
            <PlanCard
              summary={summary}
              pending={false}
              error={false}
              onHowToRead={() => openWhy({ mode: 'general' })}
            />
            <ResponsiveGrid
              minItemWidth={theme.layout.predictionCardMin}
              maxColumns={3}
              testID="prediction-grid"
            >
              {predictions.data.items.map((item, index) => (
                <FadeRise key={item.menuItemId} index={index}>
                  <DecisionCard
                    item={item}
                    menuItem={byId.get(item.menuItemId) ?? null}
                    history={recent.data?.get(item.menuItemId) ?? []}
                    onWhy={() =>
                      openWhy({
                        mode: 'item',
                        item,
                        targetDate: predictions.data?.targetDate ?? '',
                      })
                    }
                  />
                </FadeRise>
              ))}
            </ResponsiveGrid>
            <AppText variant="captionXs" color="textMuted" align="center">
              {t('predictions.footerNote')}
            </AppText>
          </>
        )}
      </View>

      <WhySheet visible={whyOpen} onClose={() => setWhyOpen(false)} item={whyItem} />
    </Screen>
  );
}

/** A loading card shaped like a decision card, never a spinner over a blank page. */
function PredictionSkeleton() {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View aria-hidden>
      <Card>
        <View style={styles.skeletonHead}>
          <Skeleton
            width={theme.layout.thumbSize}
            height={theme.layout.thumbSize}
            radius="md"
          />
          <View style={styles.skeletonText}>
            <Skeleton width="70%" height={18} />
            <Skeleton width="45%" height={12} />
          </View>
        </View>
        <Skeleton width="60%" height={32} />
        <Skeleton width="100%" height={6} radius="pill" />
        <Skeleton width="80%" height={14} />
        <Skeleton width="100%" height={48} radius="md" />
      </Card>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xxl,
    gap: t.spacing.xl,
  },
  skeletonHead: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  skeletonText: { flex: 1, gap: t.spacing.sm },
}));
