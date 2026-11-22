import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  Button,
  Card,
  Icon,
  PhotoThumb,
  PriceTag,
  StatusChip,
} from '@/components';
import { formatPortions, weekdayShort } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { MenuItem, RecentLog } from '../api';
import { priceForDiscount, type ItemPrediction } from '../predictions';
import { HistoryChart } from './HistoryChart';
import { RangeBand } from './RangeBand';

type DecisionCardProps = {
  item: ItemPrediction;
  menuItem: MenuItem | null;
  history: RecentLog[];
  onWhy: () => void;
};

/**
 * One menu's decision for tomorrow: leftover as the hero, production beside it, a concrete
 * discount price, the labelled history and an on-demand explanation. No fake arithmetic: the
 * production and leftover are two separate model outputs.
 */
export function DecisionCard({ item, menuItem, history, onWhy }: DecisionCardProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const p = item.prediction;

  if (p === null) {
    return (
      <Card testID={`prediction-${item.menuItemId}`} style={styles.insufficientCard}>
        <Head item={item} menuItem={menuItem} />
        <View style={styles.insufficientBody}>
          <View style={styles.insufficientTitle}>
            <Icon name="info" size="sm" color="textMuted" />
            <AppText variant="titleMd" style={styles.flex}>
              {t('predictions.insufficientTitle')}
            </AppText>
          </View>
          <AppText variant="labelSm" color="textMuted">
            {t('predictions.insufficientMessage')}
          </AppText>
          <Button
            label={t('predictions.logProduction')}
            icon="clipboard-list"
            variant="secondary"
            block
            onPress={() => router.push('/canteen/log')}
          />
        </View>
      </Card>
    );
  }

  const leftover = Math.round(p.predictedLeftover);
  const low =
    p.predictedLow !== null && p.predictedLow !== undefined ? Math.round(p.predictedLow) : null;
  const high =
    p.predictedHigh !== null && p.predictedHigh !== undefined ? Math.round(p.predictedHigh) : null;
  const hasRange = low !== null && high !== null;
  const rangeCaption =
    low !== null && high !== null
      ? high > low
        ? t('predictions.rangePlain', { low, high })
        : t('predictions.rangePoint', { count: low })
      : null;
  const discountPrice = priceForDiscount(item.normalPrice, p.suggestedDiscountPercent);
  const days = history
    .map((log) =>
      t('predictions.historyDay', {
        day: weekdayShort(log.log_date, i18n.language),
        count: formatPortions(log.leftover),
      }),
    )
    .join(', ');
  const historyLabel =
    history.length > 0
      ? t('predictions.historyA11y', { days, count: formatPortions(leftover) })
      : t('predictions.historyA11yNoHistory', { count: formatPortions(leftover) });

  return (
    <Card testID={`prediction-${item.menuItemId}`}>
      <Head item={item} menuItem={menuItem} />

      <View style={styles.hero}>
        <AppText variant="captionXs" color="textMuted">
          {t('predictions.leftover')}
        </AppText>
        <View style={styles.heroRow}>
          <AppText variant="metricXl" style={styles.tabular}>
            {formatPortions(leftover)}
          </AppText>
          <AppText variant="body" color="textMuted">
            {t('canteen.summary.unitPortion')}
          </AppText>
        </View>
        {hasRange && low !== null && high !== null ? (
          <RangeBand
            low={low}
            high={high}
            point={leftover}
            label={t('predictions.rangeA11y', { low, high })}
          />
        ) : null}
        {rangeCaption ? (
          <AppText variant="labelSm" color="textMuted">
            {rangeCaption}
          </AppText>
        ) : null}
      </View>

      <View style={styles.facts}>
        <View style={styles.fact}>
          <AppText variant="captionXs" color="textMuted">
            {t('predictions.production')}
          </AppText>
          <View style={styles.factRow}>
            <AppText variant="titleLg" style={styles.tabular}>
              {formatPortions(p.suggestedProduction)}
            </AppText>
            <AppText variant="labelSm" color="textMuted">
              {t('canteen.summary.unitPortion')}
            </AppText>
          </View>
        </View>

        <View style={styles.factDivider} aria-hidden />

        <View style={styles.fact}>
          <AppText variant="captionXs" color="textMuted">
            {t('predictions.discountSuggestion', { percent: p.suggestedDiscountPercent })}
          </AppText>
          <PriceTag
            normalPrice={item.normalPrice}
            discountPrice={discountPrice}
            hideBadge
          />
        </View>
      </View>

      <Button
        label={t('predictions.createOffer')}
        icon="store"
        variant="secondary"
        block
        accessibilityLabel={t('predictions.createOfferA11y', {
          name: item.name,
          percent: p.suggestedDiscountPercent,
        })}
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

      <HistoryChart
        history={history}
        predicted={leftover}
        language={i18n.language}
        label={historyLabel}
      />

      <Button
        label={t('predictions.why')}
        icon="circle-help"
        variant="link"
        size="compact"
        onPress={onWhy}
      />
    </Card>
  );
}

function Head({ item, menuItem }: { item: ItemPrediction; menuItem: MenuItem | null }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const p = item.prediction;
  const line = menuItem?.category ?? '';
  return (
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
        {line ? (
          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
            {line}
          </AppText>
        ) : null}
        {p !== null && (p.inputsSimulated || p.sampleCount < 3) ? (
          <View style={styles.chips}>
            {p.inputsSimulated ? (
              <Badge label={t('predictions.simulated')} tone="neutral" icon="flask-conical" />
            ) : null}
            {p.sampleCount < 3 ? (
              <StatusChip
                label={t('predictions.lowData')}
                tone="urgency"
                icon="triangle-alert"
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  headText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.xs,
    paddingTop: t.spacing.xs / 2,
  },
  hero: { gap: t.spacing.xs },
  heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  facts: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  fact: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  factRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs, flexWrap: 'wrap' },
  factDivider: {
    width: t.layout.hairline,
    backgroundColor: t.colors.borderInput,
    opacity: 0.4,
    alignSelf: 'stretch',
  },
  insufficientCard: {
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
    backgroundColor: 'transparent',
  },
  insufficientBody: { gap: t.spacing.sm },
  insufficientTitle: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  flex: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
}));
